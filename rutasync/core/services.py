from .images import image_url
from datetime import date, time, timedelta
from decimal import Decimal, InvalidOperation
from django.db.models import Sum
from django.utils import timezone
from .models import Stop, Audit

class Invalid(Exception): pass
def number(value, low=0, high=10000):
    if isinstance(value, bool): raise Invalid("Número inválido.")
    try:
        n=int(value)
        if str(n)!=str(value) or not low<=n<=high: raise ValueError()
        return n
    except (ValueError, TypeError): raise Invalid("Número fuera del rango permitido.")
def money(value):
    try:
        n=Decimal(str(value))
        if not n.is_finite() or n<0 or n>Decimal("99999999") or n.as_tuple().exponent < -2: raise ValueError()
        return n.quantize(Decimal(".01"))
    except (ValueError, InvalidOperation): raise Invalid("Importe inválido; usa hasta dos decimales.")
def day(value):
    try:
        d=date.fromisoformat(value)
        if d<timezone.localdate() or d>timezone.localdate()+timedelta(days=365): raise ValueError()
        return d
    except (ValueError, TypeError): raise Invalid("Fecha fuera de los próximos 365 días.")
def clock(value):
    try: return time.fromisoformat(value)
    except (ValueError,TypeError): raise Invalid("Horario inválido.")
def minutes(t): return t.hour*60+t.minute
def consumed(slot, exclude=None):
    qs=Stop.objects.filter(slot=slot,state="confirmed",trip__cancelled=False)
    if exclude: qs=qs.exclude(pk=exclude)
    return qs.aggregate(n=Sum("trip__people"))["n"] or 0
def stop_conflicts(stop):
    issues=[]
    slot=stop.slot
    if not slot:
        return ["Disponibilidad por consultar."]
    if slot.establishment_id!=stop.establishment_id or slot.date!=stop.trip.date:
        issues.append("La franja no corresponde al establecimiento o fecha del grupo.")
    if slot.blocked: issues.append("El anfitrión bloqueó esta franja.")
    if minutes(stop.start)<minutes(slot.start) or minutes(stop.start)+stop.duration>minutes(slot.end):
        issues.append("La visita no cabe en el horario del anfitrión.")
    free=slot.capacity-consumed(slot,stop.pk)
    if stop.trip.people>free:
        issues.append(f"Capacidad insuficiente: {free} cupos disponibles para {stop.trip.people} personas.")
    if slot.date<timezone.localdate(): issues.append("La fecha de visita ya pasó.")
    return issues
def conflicts(trip):
    result=[]
    previous=None
    for stop in trip.stops.select_related("slot","trip","establishment"):
        for message in stop_conflicts(stop):
            result.append({"stopId":stop.id,"message":message})
        if previous and minutes(stop.start)<minutes(previous.start)+previous.duration+stop.travel:
            result.append({"stopId":stop.id,"message":"Superposición o traslado insuficiente respecto a la parada anterior."})
        previous=stop
    return result
def status(trip, issues=None):
    states=list(trip.stops.values_list("state",flat=True))
    if trip.cancelled: return "cancelled"
    if not states: return "draft"
    if (issues if issues is not None else conflicts(trip)) or any(s in ["rejected","alternative"] for s in states): return "adjustments"
    if all(s=="confirmed" for s in states): return "confirmed"
    if any(s!="draft" for s in states): return "coordinating"
    return "draft"
def audit(trip,user,message):
    Audit.objects.create(trip=trip,actor=user,action=message,revision=trip.revision)
def invalidate(trip,user,message):
    trip.revision+=1
    trip.save()
    trip.stops.update(state="draft",requested_at=None,responded_at=None,alternative=None,note="")
    audit(trip,user,message+"; se requiere reconfirmar todas las paradas.")
def slot_data(s):
    return {"id":s.id,"date":str(s.date),"start":s.start.strftime("%H:%M"),"end":s.end.strftime("%H:%M"),"capacity":s.capacity,"available":max(0,s.capacity-consumed(s)),"blocked":s.blocked,"updatedAt":s.updated_at.isoformat()}
def establishment_data(e):
    return {"id":e.id,"name":e.name,"category":e.category,"area":e.area,"description":e.description,"tags":e.tags,"service":e.service,"duration":e.duration,"price":str(e.price) if e.price is not None else None,"contact":e.contact,"sourceUrl":e.source_url,"provenance":e.provenance,"image":e.image,"imageUrl":image_url(e.image),"ownerId":e.owner_id,"updatedAt":e.updated_at.isoformat(),"slots":[slot_data(s) for s in e.slot_set.filter(date__gte=timezone.localdate())]}
def trip_data(t, financial=True):
    issues=conflicts(t)
    stops=[]
    for s in t.stops.select_related("establishment","slot","alternative"):
        stops.append({"id":s.id,"establishmentId":s.establishment_id,"name":s.establishment.name,"service":s.establishment.service,"position":s.position,"slotId":s.slot_id,"start":s.start.strftime("%H:%M"),"duration":s.duration,"travel":s.travel,"state":s.state,"note":s.note,"alternative":slot_data(s.alternative) if s.alternative else None,"requestedAt":s.requested_at.isoformat() if s.requested_at else None,"respondedAt":s.responded_at.isoformat() if s.responded_at else None,"demo":s.establishment.provenance=="demo",**({"price":str(s.price) if s.price is not None else None} if financial else {})})
    d={"id":t.id,"name":t.name,"agency":t.agency.name,"date":str(t.date),"people":t.people,"revision":t.revision,"status":status(t,issues),"stops":stops,"conflicts":issues,"confirmed":sum(s["state"]=="confirmed" for s in stops),"updatedAt":t.updated_at.isoformat(),"history":[{"action":h.action,"at":h.at.isoformat(),"revision":h.revision} for h in t.history.all()[:30]]}
    if financial:
        sale=Decimal(t.sale_price);fixed=Decimal(t.fixed_cost)
        cost=fixed+sum((s.price or Decimal(0))*t.people for s in t.stops.all())
        profit=sale-cost
        d["costs"]={"fixed":str(t.fixed_cost),"sale":str(t.sale_price),"total":str(cost),"profit":str(profit),"perPerson":str((sale/t.people).quantize(Decimal(".01"))),"margin":str((profit/sale*100).quantize(Decimal(".01"))) if t.sale_price else None,"incomplete":any(s.price is None for s in t.stops.all())}
    return d

