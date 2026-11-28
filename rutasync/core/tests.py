import json, threading
from datetime import time, timedelta
from decimal import Decimal
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from django.contrib.auth.models import User
from django.test import TestCase, TransactionTestCase, Client
from django.db import close_old_connections
from django.utils import timezone
from .models import *
from .services import trip_data, status
from .assistant import search

class Setup:
    def create_records(self):
        self.date=timezone.localdate()+timedelta(days=1)
        self.agency=Organization.objects.create(name="Agency A",kind="agency")
        self.other=Organization.objects.create(name="Agency B",kind="agency")
        self.host=Organization.objects.create(name="Host",kind="host")
        self.a=User.objects.create_user("a",password="test-password")
        self.b=User.objects.create_user("b",password="test-password")
        self.h=User.objects.create_user("h",password="test-password")
        for u,o in [(self.a,self.agency),(self.b,self.other),(self.h,self.host)]: Membership.objects.create(user=u,organization=o)
        self.e=Establishment.objects.create(owner=self.host,name="Pedal",category="bicicletas",area="Tarija",description="Alquiler de bicicletas y cascos",tags=["bicicleta","bike"],service="Bicicleta",duration=60,price=Decimal("10.00"),contact="contacto privado que no va al modelo")
        self.slot=Slot.objects.create(establishment=self.e,date=self.date,start=time(8),end=time(18),capacity=24)
    def make_trip(self, agency=None, people=18, slot=None, start=time(9), state="draft"):
        t=Trip.objects.create(agency=agency or self.agency,name="Group",date=self.date,people=people)
        s=Stop.objects.create(trip=t,establishment=(slot or self.slot).establishment,slot=slot or self.slot,start=start,duration=60,position=0,state=state,price=Decimal("10"))
        return t,s
    def post(self,user,**data):
        self.client.force_login(user)
        return self.client.post("/api/action",json.dumps(data),content_type="application/json")
    def send(self,t):
        t.refresh_from_db()
        return self.post(self.a,action="send",tripId=t.id,revision=t.revision)
    def respond(self,s,decision="confirmed",**kwargs):
        s.trip.refresh_from_db()
        return self.post(self.h,action="respond",stopId=s.id,revision=s.trip.revision,decision=decision,**kwargs)

class WorkflowTests(Setup,TestCase):
    def setUp(self): self.create_records()
    def test_four_stops_only_confirm_after_all_hosts(self):
        t,s=self.make_trip()
        for i in range(1,4):
            e=Establishment.objects.create(owner=self.host,name=f"Host {i}",category="bodega",area="Valle",service="Visit",duration=60)
            slot=Slot.objects.create(establishment=e,date=self.date,start=time(8),end=time(18),capacity=24)
            Stop.objects.create(trip=t,establishment=e,slot=slot,start=time(9+i*2),duration=60,position=i,travel=20)
        self.assertEqual(self.send(t).status_code,200)
        for i,s in enumerate(t.stops.all()):
            self.assertEqual(self.respond(s).status_code,200)
            self.assertEqual(status(t),"confirmed" if i==3 else "coordinating")
        self.assertEqual(t.history.filter(action__contains="confirmed").count(),4)
    def test_capacity_twelve_blocks_eighteen(self):
        self.slot.capacity=12;self.slot.save();t,s=self.make_trip()
        response=self.send(t);self.assertEqual(response.status_code,400)
        self.assertIn("Capacidad",response.json()["error"])
        s.refresh_from_db();self.assertEqual(s.state,"draft")
    def test_overlap_and_travel_conflicts(self):
        t,s=self.make_trip()
        Stop.objects.create(trip=t,establishment=self.e,slot=self.slot,start=time(10),duration=60,position=1,travel=20)
        self.assertEqual(self.send(t).status_code,400)
    def test_missing_availability_is_not_available(self):
        t,s=self.make_trip();s.slot=None;s.save()
        self.assertEqual(self.send(t).status_code,400)
    def test_send_is_idempotent(self):
        t,s=self.make_trip()
        self.assertEqual(self.send(t).status_code,200);self.assertEqual(self.send(t).status_code,200)
        self.assertEqual(t.stops.count(),1);self.assertEqual(t.history.count(),1)
    def test_change_group_invalidates_and_releases(self):
        t,s=self.make_trip();self.send(t);self.respond(s)
        r=self.post(self.a,action="edit_trip",tripId=t.id,revision=1,name="Changed",date=str(self.date),people=25)
        self.assertEqual(r.status_code,200);s.refresh_from_db();t.refresh_from_db()
        self.assertEqual(t.revision,2);self.assertEqual(s.state,"draft")
        self.assertEqual(self.send(t).status_code,400)
        self.assertEqual(self.post(self.a,action="send",tripId=t.id,revision=1).status_code,400)
    def test_alternative_requires_explicit_agency_acceptance_and_resend(self):
        t,s=self.make_trip();self.send(t)
        alternative=Slot.objects.create(establishment=self.e,date=self.date,start=time(18),end=time(20),capacity=24)
        self.assertEqual(self.respond(s,"alternative",slotId=alternative.id,note="Más tarde").status_code,200)
        self.assertEqual(status(t),"adjustments")
        self.assertEqual(self.post(self.a,action="accept_alternative",tripId=t.id,revision=1,stopId=s.id).status_code,200)
        s.refresh_from_db();self.assertEqual(s.state,"draft");self.assertEqual(s.start,time(18))
        self.send(t);self.assertEqual(self.respond(s).status_code,200);self.assertEqual(status(t),"confirmed")
    def test_rejected_and_cancelled_cannot_be_confirmed(self):
        t,s=self.make_trip();self.send(t)
        self.assertEqual(self.respond(s,"rejected",note="Cerrado").status_code,200)
        self.assertEqual(status(t),"adjustments")
        self.assertEqual(self.respond(s).status_code,400)
        self.assertEqual(self.post(self.a,action="cancel",tripId=t.id,revision=1).status_code,200)
        self.assertEqual(self.send(t).status_code,400)
    def test_org_permissions_and_financial_separation(self):
        t,s=self.make_trip();self.send(t)
        self.assertEqual(self.post(self.b,action="cancel",tripId=t.id,revision=1).status_code,403)
        self.client.force_login(self.b);self.assertEqual(self.client.get("/api/data").json()["trips"],[])
        self.assertEqual(self.client.get(f"/api/trips/{t.id}/pdf").status_code,403)
        self.client.force_login(self.h);data=self.client.get("/api/data").json()
        self.assertEqual(data["trips"],[]);self.assertNotIn("price",data["requests"][0]);self.assertNotIn("costs",data["requests"][0])
        self.assertEqual(self.post(self.a,action="respond",stopId=s.id,revision=1,decision="confirmed").status_code,403)
    def test_pdf_download_and_status(self):
        t,s=self.make_trip();self.client.force_login(self.a)
        r=self.client.get(f"/api/trips/{t.id}/pdf")
        self.assertEqual(r.status_code,200);self.assertTrue(r.content.startswith(b"%PDF"));self.assertIn(b"BORRADOR",r.content);self.assertNotIn(b"margin",r.content)
        self.assertEqual(trip_data(t)["status"],"draft")
        self.send(t);self.respond(s);self.assertEqual(trip_data(t)["status"],"confirmed")
        self.client.force_login(self.a);r=self.client.get(f"/api/trips/{t.id}/pdf");self.assertEqual(r["Content-Type"],"application/pdf");self.assertIn(b"RECORRIDO CONFIRMADO",r.content);self.assertNotIn(b"BORRADOR",r.content)
    def test_decimal_costs_margin_not_markup(self):
        t,s=self.make_trip(people=2);t.fixed_cost=Decimal("10");t.sale_price=Decimal("40");t.save()
        c=trip_data(t)["costs"];self.assertEqual(c["total"],"30.00");self.assertEqual(c["profit"],"10.00");self.assertEqual(c["margin"],"25.00")
    def test_slot_overlap_and_blocking_confirmed(self):
        t,s=self.make_trip();self.send(t);self.respond(s)
        self.assertEqual(self.post(self.h,action="block_slot",slotId=self.slot.id,establishmentId=self.e.id).status_code,400)
        self.assertEqual(self.post(self.h,action="slot",establishmentId=self.e.id,date=str(self.date),start="09:00",end="10:00",capacity=20).status_code,400)
    def test_csrf_and_authentication(self):
        c=Client(enforce_csrf_checks=True)
        self.assertEqual(c.get("/api/data").status_code,401)
        self.assertEqual(c.post("/api/login",json.dumps({"username":"a","password":"test-password"}),content_type="application/json").status_code,403)
        c.get("/");token=c.cookies["csrftoken"].value
        r=c.post("/api/login",json.dumps({"username":"a","password":"test-password"}),content_type="application/json",HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code,200)

class AssistantTests(Setup,TestCase):
    def setUp(self): self.create_records()
    def test_sample_records_are_hidden_from_directory_and_search(self):
        t,s=self.make_trip(state="pending")
        self.e.provenance="demo";self.e.save()
        self.client.force_login(self.a)
        with self.settings(SHOW_SAMPLE_DATA=False):
            data=self.client.get("/api/data").json()
            self.assertEqual(data["establishments"],[])
            self.assertEqual(data["trips"],[])
            self.assertEqual(data["requests"],[])
            self.assertEqual(search("bicicleta",use_ai=False)["ids"],[])
        self.assertTrue(Establishment.objects.filter(pk=self.e.pk).exists())
    def test_local_bike_synonyms_and_no_result(self):
        result=search("quiero buscar contato de bicicleta",use_ai=False)
        self.assertEqual(result["ids"],[self.e.id]);self.assertEqual(result["mode"],"local")
        self.assertEqual(search("helicóptero",use_ai=False)["ids"],[])
        self.assertEqual(search("Alquiler de helicóptero",use_ai=False)["ids"],[])
    @patch.dict("os.environ",{"GEMINI_API_KEY":"fake","GEMINI_MODEL":"test"})
    def test_grounded_gemini_does_not_receive_contacts(self):
        captured={}
        class Response:
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def read(self): return json.dumps({"candidates":[{"content":{"parts":[{"text":json.dumps({"ids":[captured["id"]],"intent":"search"})}]}}]}).encode()
        def fake(req,timeout):
            captured["body"]=req.data.decode();captured["id"]=self.e.id
            return Response()
        with patch("core.assistant.urlopen",fake): result=search("bicicletas")
        self.assertEqual(result["mode"],"gemini");self.assertEqual(result["ids"],[self.e.id])
        self.assertNotIn(self.e.contact,captured["body"]);self.assertNotIn("price",captured["body"])
    @patch.dict("os.environ",{"GEMINI_API_KEY":"fake"})
    def test_model_failure_falls_back_without_inventing(self):
        with patch("core.assistant.urlopen",side_effect=TimeoutError):
            result=search("bicicleta")
        self.assertEqual(result["mode"],"local");self.assertEqual(result["ids"],[self.e.id])
    @patch.dict("os.environ",{"GEMINI_API_KEY":"fake"})
    def test_invented_id_is_rejected(self):
        class Response:
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def read(self): return json.dumps({"candidates":[{"content":{"parts":[{"text":'{"ids":[99999],"intent":"search"}'}]}}]}).encode()
        with patch("core.assistant.urlopen",return_value=Response()): result=search("bicicleta")
        self.assertEqual(result["mode"],"local");self.assertNotIn(99999,result["ids"])

class ConcurrencyTests(Setup,TransactionTestCase):
    def setUp(self): self.create_records()
    def test_two_agencies_compete_for_last_capacity(self):
        t1,s1=self.make_trip(state="pending")
        t2,s2=self.make_trip(agency=self.other,state="pending")
        clients=[Client(),Client()]
        for c in clients: c.force_login(self.h)
        barrier=threading.Barrier(2)
        def confirm(pair):
            close_old_connections();c,s=pair;barrier.wait()
            try: return c.post("/api/action",json.dumps({"action":"respond","stopId":s.id,"revision":1,"decision":"confirmed"}),content_type="application/json").status_code
            finally: close_old_connections()
        with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(confirm,zip(clients,[s1,s2])))
        self.assertEqual(sorted(results),[200,400])
        self.assertEqual(Stop.objects.filter(slot=self.slot,state="confirmed").count(),1)

