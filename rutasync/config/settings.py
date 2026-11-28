import os, secrets
from pathlib import Path
BASE_DIR = Path(__file__).resolve().parent.parent
ROOT = BASE_DIR.parent
for line in (ROOT / ".env").read_text(encoding="utf-8-sig").splitlines() if (ROOT / ".env").exists() else []:
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"'))
DEBUG = os.getenv("DJANGO_DEBUG", "1") == "1"
DEMO_MODE = DEBUG and os.getenv("RUTASYNC_DEMO", "1") == "1"
SHOW_SAMPLE_DATA = DEBUG and os.getenv("BETTERTOURS_SHOW_SAMPLES", "0") == "1"
(ROOT / "data").mkdir(exist_ok=True)
secret_file = ROOT / "data/django-secret"
if not secret_file.exists():
    try: secret_file.write_text(secrets.token_urlsafe(48), encoding="utf8")
    except OSError: pass
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or secret_file.read_text()
ALLOWED_HOSTS = os.getenv("DJANGO_ALLOWED_HOSTS", "127.0.0.1,localhost,testserver").split(",")
INSTALLED_APPS = ["django.contrib.admin","django.contrib.auth","django.contrib.contenttypes","django.contrib.sessions","django.contrib.messages","django.contrib.staticfiles","core"]
MIDDLEWARE = ["django.middleware.security.SecurityMiddleware","core.middleware.PrivateResponses","django.contrib.sessions.middleware.SessionMiddleware","django.middleware.common.CommonMiddleware","django.middleware.csrf.CsrfViewMiddleware","django.contrib.auth.middleware.AuthenticationMiddleware","django.contrib.messages.middleware.MessageMiddleware","django.middleware.clickjacking.XFrameOptionsMiddleware"]
ROOT_URLCONF = "config.urls"
TEMPLATES = [{"BACKEND":"django.template.backends.django.DjangoTemplates","DIRS":[BASE_DIR/"templates"],"APP_DIRS":True,"OPTIONS":{"context_processors":["django.template.context_processors.request","django.contrib.auth.context_processors.auth","django.contrib.messages.context_processors.messages"]}}]
WSGI_APPLICATION = "config.wsgi.application"
if os.getenv("POSTGRES_DB"):
    DATABASES = {"default":{"ENGINE":"django.db.backends.postgresql","NAME":os.environ["POSTGRES_DB"],"USER":os.getenv("POSTGRES_USER","postgres"),"PASSWORD":os.getenv("POSTGRES_PASSWORD",""),"HOST":os.getenv("POSTGRES_HOST","127.0.0.1"),"PORT":os.getenv("POSTGRES_PORT","5432")}}
else:
    DATABASES = {"default":{"ENGINE":"django.db.backends.sqlite3","NAME":ROOT/"data/rutasync.sqlite3","OPTIONS":{"timeout":20,"transaction_mode":"IMMEDIATE"},"TEST":{"NAME":ROOT/"data"/f"test-rutasync-{os.getpid()}.sqlite3"}}}
LANGUAGE_CODE = "es"
TIME_ZONE = "America/La_Paz"
USE_TZ = True
STATIC_URL = "/static/"
STATICFILES_DIRS = [BASE_DIR/"static"]
STATIC_ROOT = BASE_DIR/"staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_AGE = 28800
LOGIN_URL = "/"
DATA_UPLOAD_MAX_MEMORY_SIZE = 65536
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

