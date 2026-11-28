from django.contrib import admin
from django.urls import path
from core import views
urlpatterns=[path("",views.home),path("workspace/",views.home),path("api/session",views.session),path("api/login",views.sign_in),path("api/logout",views.sign_out),path("api/data",views.data),path("api/action",views.action),path("api/assistant",views.assistant),path("api/trips/<int:pk>/pdf",views.pdf),path("sw.js",views.worker),path("offline/",views.offline),path("admin/",admin.site.urls)]

