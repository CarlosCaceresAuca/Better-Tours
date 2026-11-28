import json
from functools import lru_cache
from urllib.parse import quote, urlparse
from django.conf import settings

@lru_cache(maxsize=1)
def image_manifest():
    path = settings.BASE_DIR / 'static/rutasync/cloudinary-images.json'
    return json.loads(path.read_text(encoding='utf8')) if path.exists() else {}

def image_url(name):
    url = image_manifest().get(name, {}).get('url', '')
    parsed = urlparse(url)
    if parsed.scheme == 'https' and parsed.netloc == 'res.cloudinary.com' and parsed.path.startswith('/loemlmfc/image/upload/'):
        return url
    return '/static/rutasync/images/' + quote(name, safe='') if name else ''
