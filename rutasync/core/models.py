from django.db import models
from django.contrib.auth.models import User

class Organization(models.Model):
    name = models.CharField(max_length=160)
    kind = models.CharField(max_length=16, choices=[("agency","Agencia"),("host","Establecimiento")])
    def __str__(self): return self.name

class Membership(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE)

class Establishment(models.Model):
    owner = models.ForeignKey(Organization, null=True, blank=True, on_delete=models.PROTECT)
    name = models.CharField(max_length=160)
    category = models.CharField(max_length=40)
    area = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    tags = models.JSONField(default=list)
    service = models.CharField(max_length=160)
    duration = models.PositiveIntegerField(default=60)
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    contact = models.CharField(max_length=160, blank=True)
    source_url = models.URLField(blank=True)
    provenance = models.CharField(max_length=20, default="registered")
    image = models.CharField(max_length=120, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    def __str__(self): return self.name

class Slot(models.Model):
    establishment = models.ForeignKey(Establishment, on_delete=models.CASCADE)
    date = models.DateField()
    start = models.TimeField()
    end = models.TimeField()
    capacity = models.PositiveIntegerField()
    blocked = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=["establishment","date","start"],name="unique_slot_start")]
        ordering = ["date","start"]

class Trip(models.Model):
    agency = models.ForeignKey(Organization,on_delete=models.PROTECT)
    name = models.CharField(max_length=160)
    date = models.DateField()
    people = models.PositiveIntegerField()
    revision = models.PositiveIntegerField(default=1)
    cancelled = models.BooleanField(default=False)
    fixed_cost = models.DecimalField(max_digits=12,decimal_places=2,default=0)
    sale_price = models.DecimalField(max_digits=12,decimal_places=2,default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

class Stop(models.Model):
    trip = models.ForeignKey(Trip,related_name="stops",on_delete=models.CASCADE)
    establishment = models.ForeignKey(Establishment,on_delete=models.PROTECT)
    slot = models.ForeignKey(Slot,null=True,blank=True,on_delete=models.PROTECT)
    position = models.PositiveIntegerField()
    start = models.TimeField()
    duration = models.PositiveIntegerField()
    travel = models.PositiveIntegerField(default=20)
    state = models.CharField(max_length=20,default="draft")
    note = models.CharField(max_length=500,blank=True)
    price = models.DecimalField(max_digits=10,decimal_places=2,null=True,blank=True)
    requested_at = models.DateTimeField(null=True,blank=True)
    responded_at = models.DateTimeField(null=True,blank=True)
    alternative = models.ForeignKey(Slot,null=True,blank=True,on_delete=models.SET_NULL,related_name="alternatives")
    class Meta: ordering=["position","id"]

class Audit(models.Model):
    trip = models.ForeignKey(Trip,related_name="history",on_delete=models.CASCADE)
    actor = models.ForeignKey(User,null=True,on_delete=models.SET_NULL)
    action = models.CharField(max_length=240)
    at = models.DateTimeField(auto_now_add=True)
    revision = models.PositiveIntegerField()
    class Meta: ordering=["-at"]

