from django.contrib import admin
from .models import Organization, Membership, Establishment, Slot, Trip, Stop, Audit
for model in [Organization,Membership,Establishment,Slot,Trip,Stop,Audit]: admin.site.register(model)
admin.site.site_header="RutaSync · Administración"

