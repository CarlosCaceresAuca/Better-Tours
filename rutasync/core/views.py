import json
from datetime import timedelta
from functools import wraps
from io import BytesIO
from xml.sax.saxutils import escape
from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.core.cache import cache
from django.db import transaction
from django.http import JsonResponse, HttpResponse
from django.shortcuts import render, get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_POST
from .models import Organization, Membership, Establishment, Slot, Trip, Stop
from .services import *
from .assistant import search

def payload(request):
    try:
        d=json.loads(request.body)
        if not isinstance(d,dict): raise ValueError()
        return d
    except (ValueError,UnicodeDecodeError): raise Invalid("Solicitud JSON inválida.")
def text(d,key,limit=160,required=True):
    value=d.get(key,"")
    if not isinstance(value,str) or len(value)>limit or (required and not value.strip()): raise Invalid("Revisa el campo "+key+".")
    return value.strip()
def org(user):
    try: return user.membership.organization
    except Membership.DoesNotExist: return None
def permitted(request,kind):
    o=org(request.user)
    if request.user.is_staff: return o
    if not o or o.kind!=kind: raise PermissionError()
    return o
def restricted(fn):
    @wraps(fn)
    def inner(request,*args,**kwargs):
        if not request.user.is_authenticated: return JsonResponse({"error":"Inicia sesión."},status=401)
        try:
            r=fn(request,*args,**kwargs)
            r["Cache-Control"]="no-store"
            return r
        except Invalid as e: return JsonResponse({"error":str(e)},status=400)
        except PermissionError: return JsonResponse({"error":"No tienes permiso para este registro."},status=403)
        except (ValueError,TypeError,KeyError): return JsonResponse({"error":"Datos incompletos o inválidos."},status=400)
    return inner
def throttle(key,max_count):
    count=cache.get(key,0)
    if count>=max_count: return True
    cache.set(key,count+1,60)
    return False
@ensure_csrf_cookie
def home(request):
    response=render(request,"app.html",{"demo":settings.DEMO_MODE})
    response["Cache-Control"]="no-store"
    return response
@ensure_csrf_cookie
def session(request):
    o=org(request.user) if request.user.is_authenticated else None
    return JsonResponse({"user":{"id":request.user.id,"name":request.user.get_full_name() or request.user.username,"role":"admin" if request.user.is_staff else o.kind if o else "none","organization":o.name if o else "Administración","organizationId":o.id if o else None} if request.user.is_authenticated else None,"demo":settings.DEMO_MODE,"ai":bool(__import__("os").getenv("GEMINI_API_KEY"))})
@require_POST
def sign_in(request):
    if throttle("login:"+request.META.get("REMOTE_ADDR",""),15): return JsonResponse({"error":"Demasiados intentos. Espera un minuto."},status=429)
    try: d=payload(request)
    except Invalid as e: return JsonResponse({"error":str(e)},status=400)
    user=authenticate(request,username=d.get("username"),password=d.get("password"))
    if not user: return JsonResponse({"error":"Usuario o contraseña incorrectos."},status=401)
    login(request,user)
    return session(request)
@require_POST
def sign_out(request):
    logout(request)
    return JsonResponse({"ok":True})
@restricted
def data(request):
    o=org(request.user);admin=request.user.is_staff
    trips=Trip.objects.all() if admin else Trip.objects.filter(agency=o) if o and o.kind=="agency" else Trip.objects.none()
    requests=Stop.objects.exclude(state="draft")
    establishments=Establishment.objects.all()
    if not settings.SHOW_SAMPLE_DATA:
        establishments=establishments.exclude(provenance="demo")
        trips=trips.exclude(stops__establishment__provenance="demo")
        requests=requests.exclude(trip__stops__establishment__provenance="demo")
    if not admin: requests=requests.filter(establishment__owner=o) if o and o.kind=="host" else requests.filter(trip__agency=o)
    rows=[]
    for s in requests.select_related("trip","trip__agency","establishment","slot","alternative"):
        rows.append({"id":s.id,"tripId":s.trip_id,"tripName":s.trip.name,"agency":s.trip.agency.name,"date":str(s.trip.date),"people":s.trip.people,"revision":s.trip.revision,"establishmentId":s.establishment_id,"name":s.establishment.name,"start":s.start.strftime("%H:%M"),"duration":s.duration,"state":s.state,"note":s.note,"requestedAt":s.requested_at.isoformat() if s.requested_at else None,"respondedAt":s.responded_at.isoformat() if s.responded_at else None})
    return JsonResponse({"establishments":[establishment_data(e) for e in establishments.order_by("id")],"trips":[trip_data(t) for t in trips.order_by("-date","-id")],"requests":rows,"syncedAt":timezone.now().isoformat(),"today":str(timezone.localdate())})
def owned_trip(request,pk,revision=None):
    t=get_object_or_404(Trip.objects.select_for_update(),pk=pk)
    if not request.user.is_staff and t.agency_id!=getattr(org(request.user),"id",None): raise PermissionError()
    if revision is not None and t.revision!=number(revision,1): raise Invalid("El recorrido cambió. Actualiza antes de continuar.")
    if t.cancelled: raise Invalid("El recorrido está cancelado.")
    return t
def owner_est(request,e):
    if not request.user.is_staff and e.owner_id!=getattr(org(request.user),"id",None): raise PermissionError()

@require_POST
@restricted
def action(request):
    d=payload(request);a=d.get("action")
    with transaction.atomic():
        if a=="create_trip":
            o=permitted(request,"agency")
            if o is None or o.kind!="agency": raise Invalid("Usa una cuenta de agencia para crear grupos.")
            t=Trip.objects.create(agency=o,name=text(d,"name"),date=day(d.get("date")),people=number(d.get("people"),1,200))
            audit(t,request.user,"Creación del grupo")
            return JsonResponse({"tripId":t.id})
        if a in ["edit_trip","add_stop","edit_stop","remove_stop","reorder","send","cancel","costs","accept_alternative"]:
            permitted(request,"agency");t=owned_trip(request,d.get("tripId"),d.get("revision"))
            if d.get("revision") is None: raise Invalid("Falta la versión del recorrido.")
            if a=="edit_trip":
                t.name=text(d,"name");t.date=day(d.get("date"));t.people=number(d.get("people"),1,200)
                invalidate(t,request.user,"Cambio de datos del grupo")
            elif a=="costs":
                t.fixed_cost=money(d.get("fixed"));t.sale_price=money(d.get("sale"));t.save()
                audit(t,request.user,"Actualización de costos internos")
            elif a=="add_stop":
                e=get_object_or_404(Establishment,pk=d.get("establishmentId"))
                if t.stops.count()>=12: raise Invalid("Máximo 12 paradas por experiencia.")
                slot=get_object_or_404(Slot,pk=d.get("slotId"),establishment=e,date=t.date) if d.get("slotId") else None
                invalidate(t,request.user,"Se añadió "+e.name)
                Stop.objects.create(trip=t,establishment=e,slot=slot,position=t.stops.count(),start=clock(d.get("start")),duration=number(d.get("duration",e.duration),5,720),travel=number(d.get("travel",20),0,360),price=e.price)
            elif a in ["edit_stop","remove_stop","accept_alternative"]:
                s=get_object_or_404(Stop,pk=d.get("stopId"),trip=t)
                if a=="remove_stop":
                    invalidate(t,request.user,"Se retiró "+s.establishment.name);s.delete()
                elif a=="edit_stop":
                    slot=get_object_or_404(Slot,pk=d.get("slotId"),establishment=s.establishment,date=t.date) if d.get("slotId") else None
                    invalidate(t,request.user,"Se modificó el horario de "+s.establishment.name)
                    s.refresh_from_db();s.slot=slot;s.start=clock(d.get("start"));s.duration=number(d.get("duration"),5,720);s.travel=number(d.get("travel"),0,360);s.save()
                else:
                    if s.state!="alternative" or not s.alternative_id: raise Invalid("No hay una alternativa vigente.")
                    slot=s.alternative
                    if slot.date!=t.date: raise Invalid("La alternativa es para otra fecha. Cambia la fecha del grupo y revisa todas sus paradas.")
                    invalidate(t,request.user,"La agencia aceptó una alternativa de horario")
                    s.refresh_from_db();s.slot=slot;s.start=slot.start;s.save()
                    # It becomes a draft. Explicit send revalidates the whole itinerary.
            elif a=="reorder":
                ids=d.get("ids")
                if not isinstance(ids,list) or sorted(ids)!=sorted(t.stops.values_list("id",flat=True)): raise Invalid("Orden inválido.")
                invalidate(t,request.user,"Cambio de orden del recorrido")
                for i,pk in enumerate(ids): t.stops.filter(pk=pk).update(position=i)
            elif a=="cancel":
                t.cancelled=True;t.revision+=1;t.save();t.stops.update(state="cancelled",alternative=None)
                audit(t,request.user,"Cancelación; cupos liberados")
            elif a=="send":
                if not t.stops.exists(): raise Invalid("Añade al menos una parada.")
                issues=conflicts(t)
                if issues: raise Invalid(" · ".join(x["message"] for x in issues))
                pending=t.stops.exclude(state__in=["pending","confirmed"])
                count=pending.count()
                pending.update(state="pending",requested_at=timezone.now(),responded_at=None,note="",alternative=None)
                if count: audit(t,request.user,f"Envío de {count} solicitudes; pendientes no reservan cupos")
            return JsonResponse({"tripId":t.id})
        if a=="respond":
            permitted(request,"host")
            ref=get_object_or_404(Stop,pk=d.get("stopId"))
            t=Trip.objects.select_for_update().get(pk=ref.trip_id)
            s=Stop.objects.select_related("establishment","slot","trip").get(pk=ref.id)
            owner_est(request,s.establishment)
            if t.cancelled or s.state!="pending" or t.revision!=number(d.get("revision"),1): raise Invalid("La solicitud ya cambió. Actualiza la vista.")
            decision=d.get("decision");s.note=text(d,"note",500,False)
            if decision=="confirmed":
                if not s.slot_id: raise Invalid("Sin franja declarada.")
                # PostgreSQL row lock serializes competing agencies; SQLite uses IMMEDIATE transactions.
                locked=Slot.objects.select_for_update().get(pk=s.slot_id);s.slot=locked
                issues=conflicts(t)
                if issues: raise Invalid(" · ".join(x["message"] for x in issues))
                s.state="confirmed"
            elif decision=="rejected":
                if not s.note: raise Invalid("Indica un motivo de rechazo.")
                s.state="rejected"
            elif decision=="alternative":
                slot=get_object_or_404(Slot,pk=d.get("slotId"),establishment=s.establishment)
                if slot.blocked or slot.date<timezone.localdate(): raise Invalid("Franja alternativa no disponible.")
                s.alternative=slot;s.state="alternative"
            else: raise Invalid("Respuesta inválida.")
            s.responded_at=timezone.now();s.save()
            audit(t,request.user,s.establishment.name+": "+s.state)
            return JsonResponse({"ok":True})
        if a=="establishment":
            o=permitted(request,"host")
            if d.get("id"):
                e=get_object_or_404(Establishment,pk=d["id"]);owner_est(request,e)
                if e.stop_set.filter(state__in=["confirmed","pending"]).exists(): raise Invalid("Hay visitas activas. Resuelve las solicitudes antes de modificar el servicio.")
            else: e=Establishment(owner=o,provenance="registered")
            e.name=text(d,"name");e.category=text(d,"category",40);e.area=text(d,"area",200);e.description=text(d,"description",1000,False);e.service=text(d,"service")
            e.contact=text(d,"contact",160,False);e.duration=number(d.get("duration"),5,720);e.price=money(d["price"]) if d.get("price") not in [None,""] else None
            e.tags=[x.strip()[:40] for x in text(d,"tags",300,False).split(",") if x.strip()][:10]
            e.save();return JsonResponse({"id":e.id})
        if a in ["slot","block_slot"]:
            permitted(request,"host")
            e=get_object_or_404(Establishment,pk=d.get("establishmentId"));owner_est(request,e)
            if a=="block_slot":
                s=get_object_or_404(Slot.objects.select_for_update(),pk=d.get("slotId"),establishment=e)
                if consumed(s): raise Invalid("Hay cupos confirmados. Coordina la cancelación del recorrido antes de bloquear.")
                s.blocked=not s.blocked;s.save()
            else:
                date=day(d.get("date"));start=clock(d.get("start"));end=clock(d.get("end"))
                if end<=start: raise Invalid("La hora de fin debe ser posterior al inicio.")
                # Lock parent, avoiding overlapping capacity pools on PostgreSQL.
                Establishment.objects.select_for_update().get(pk=e.pk)
                if Slot.objects.filter(establishment=e,date=date,start__lt=end,end__gt=start).exists(): raise Invalid("Ya existe una franja que se superpone.")
                Slot.objects.create(establishment=e,date=date,start=start,end=end,capacity=number(d.get("capacity"),1,500))
            return JsonResponse({"ok":True})
        raise Invalid("Acción desconocida.")

@require_POST
@restricted
def assistant(request):
    if throttle("assistant:"+str(request.user.id),5): return JsonResponse({"error":"Espera un minuto; también puedes usar los filtros del directorio."},status=429)
    d=payload(request);q=text(d,"query",600)
    history=request.session.get("search_history",[])
    result=search(q,history,use_ai=d.get("useAI",True) is True)
    request.session["search_history"]=(history+[q])[-2:]
    return JsonResponse(result)

@restricted
def pdf(request,pk):
    t=get_object_or_404(Trip,pk=pk)
    if not request.user.is_staff and (getattr(org(request.user),"kind",None)!="agency" or t.agency_id!=org(request.user).id): raise PermissionError()
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib import colors
    data=trip_data(t,False);out=BytesIO();styles=getSampleStyleSheet()
    doc=SimpleDocTemplate(out,title="Better Tours - Itinerario",leftMargin=40,rightMargin=40,pageCompression=0)
    label="RECORRIDO CONFIRMADO" if data["status"]=="confirmed" else "CANCELADO" if data["status"]=="cancelled" else "BORRADOR - RECORRIDO NO CONFIRMADO"
    flow=[Paragraph("Better Tours | "+label,styles["Title"]),Spacer(1,14),Paragraph(escape(t.name),styles["Heading1"]),Paragraph(escape(t.agency.name)+f" | {t.date} | {t.people} participantes | Versión {t.revision}",styles["Normal"]),Spacer(1,15)]
    if any(s["demo"] for s in data["stops"]): flow.append(Paragraph("DATOS DE DEMOSTRACIÓN - Sin reserva comercial real.",styles["Normal"]))
    names={"draft":"Borrador","pending":"Pendiente","confirmed":"Confirmada","rejected":"Rechazada","alternative":"Alternativa propuesta","cancelled":"Cancelada"}
    for s in data["stops"]:
        flow.extend([Paragraph(escape(s["start"]+" · "+s["name"]),styles["Heading2"]),Paragraph(escape(s["service"])+f' · {s["duration"]} min · Traslado previo estimado: {s["travel"]} min',styles["Normal"]),Paragraph(names.get(s["state"],s["state"]),styles["Normal"]),Spacer(1,8)])
    for issue in data["conflicts"]: flow.append(Paragraph(escape(issue["message"]),styles["Normal"]))
    flow.extend([Spacer(1,20),Paragraph("Emitido "+timezone.localtime().strftime("%d/%m/%Y %H:%M")+" (Bolivia). La disponibilidad puede cambiar; consulta la versión vigente.",styles["Normal"])])
    doc.build(flow)
    r=HttpResponse(out.getvalue(),content_type="application/pdf");r["Content-Disposition"]=f'attachment; filename="rutasync-{t.id}-v{t.revision}.pdf"';return r

def worker(request):
    r=HttpResponse((settings.BASE_DIR/"static/rutasync/sw.js").read_text(),content_type="text/javascript")
    r["Cache-Control"]="no-cache";return r
def offline(request):
    return render(request,"offline.html")

