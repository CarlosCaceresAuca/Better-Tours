import json
from datetime import timedelta, time
from decimal import Decimal
from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.contrib.auth.models import User
from django.utils import timezone
from core.models import *

class Command(BaseCommand):
    help="Carga una demo local idempotente, sin alterar registros existentes."
    def handle(self,*args,**options):
        if not settings.DEMO_MODE: raise CommandError("Solo disponible con RUTASYNC_DEMO=1 y DJANGO_DEBUG=1.")
        agency,_=Organization.objects.get_or_create(name="Agencia Valle · Demo",kind="agency")
        host,_=Organization.objects.get_or_create(name="Anfitriones del Valle · Demo",kind="host")
        agency2,_=Organization.objects.get_or_create(name="Agencia Sur · Demo",kind="agency")
        for username,organization,name in [("agencia",agency,"Valeria · Agencia"),("anfitrion",host,"Diego · Anfitrión"),("agencia2",agency2,"Agencia Sur")]:
            u,created=User.objects.get_or_create(username=username,defaults={"first_name":name})
            if created: u.set_password("RutaSync-demo-2026");u.save()
            Membership.objects.get_or_create(user=u,defaults={"organization":organization})
        u,created=User.objects.get_or_create(username="admin",defaults={"is_staff":True,"is_superuser":True})
        if created: u.set_password("RutaSync-demo-2026");u.save()
        demos=[
            ("Viñedo del Encuentro","bodega","Santa Ana","Visita al viñedo y degustación guiada. Servicio de prueba para coordinar grupos.",["vino","viñedo","cata","cultivo"],"Recorrido y degustación",60,"65.00",24,"bodega-1.jpg"),
            ("Destilería del Valle","destileria","El Portillo","Conoce la elaboración del singani en una visita de demostración.",["singani","destilería","vino"],"Visita a destilería",60,"45.00",24,"bodega-2.jpg"),
            ("Mesa Chapaca","restaurante","Valle de la Concepción","Almuerzo regional para grupos, sujeto a confirmación del anfitrión.",["almuerzo","gastronomía","comida"],"Almuerzo regional",90,"85.00",24,"cata.jpg"),
            ("Huerta La Ribera","huerta","Uriondo","Experiencia guiada de cultivo y productos de temporada. Datos de demostración.",["huerta","agroturismo","cultivo","rural"],"Visita guiada a la huerta",60,"30.00",24,"productor-1.jpg"),
            ("Pedal del Valle","bicicletas","Tarija y Uriondo","Alquiler de bicicletas y cascos para recorridos del valle. Contacto y cupos de demostración.",["bicicleta","alquiler","bici","ciclismo","bike","casco"],"Alquiler de bicicleta y casco",120,"70.00",12,"vid-vertical.jpg"),
            ("Traslados del Sur","transporte","Tarija","Traslados para grupos. Vehículo, conductor y recorrido sujetos a coordinación. Registro de demostración.",["bus","transporte","movilidad","traslado","minibus"],"Traslado de grupo",60,"25.00",20,"valle.jpg")
        ]
        establishments=[]
        for name,cat,area,desc,tags,service,duration,price,capacity,image in demos:
            e,_=Establishment.objects.get_or_create(name=name,provenance="demo",defaults={"owner":host,"category":cat,"area":area,"description":desc,"tags":tags,"service":service,"duration":duration,"price":Decimal(price),"contact":"Coordinador demo · solicitudes dentro de RutaSync","image":image})
            establishments.append(e)
            for offset in range(1,8):
                Slot.objects.get_or_create(establishment=e,date=timezone.localdate()+timedelta(days=offset),start=time(8),defaults={"end":time(18),"capacity":capacity})
        catalog=json.loads((settings.ROOT/"public/data/catalog.json").read_text(encoding="utf-8-sig"))
        for s in catalog["stops"]:
            source=next(x for x in catalog["sources"] if x["id"]==s["sourceId"])
            Establishment.objects.get_or_create(name=s["name"],provenance="reference",defaults={"category":"bodega" if s["kind"] not in ["finca","vinoteca"] else s["kind"],"area":s["area"],"description":"Referencia documental del catálogo anterior. No es un aliado registrado; contacta al proveedor para confirmar servicios y condiciones.","tags":["vino","referencia"],"service":"Servicio por confirmar","duration":60,"source_url":source["url"],"image":"bodega-3.jpg"})
        trip,created=Trip.objects.get_or_create(agency=agency,name="Encuentro del valle · Demo",defaults={"date":timezone.localdate()+timedelta(days=1),"people":18,"fixed_cost":Decimal(350),"sale_price":Decimal(5400)})
        if created:
            for i,(idx,hour,minute) in enumerate([(1,9,0),(0,10,30),(2,12,0),(3,14,0)]):
                e=establishments[idx];slot=Slot.objects.get(establishment=e,date=trip.date,start=time(8))
                Stop.objects.create(trip=trip,establishment=e,slot=slot,position=i,start=time(hour,minute),duration=e.duration,travel=20 if i else 0,price=e.price)
            Audit.objects.create(trip=trip,action="Grupo de demostración creado; ninguna reserva real.",revision=1)
        self.stdout.write(self.style.SUCCESS("Demo lista. Usuarios: agencia, anfitrion, agencia2, admin. Contraseña local: RutaSync-demo-2026. No usar estas cuentas en producción."))

