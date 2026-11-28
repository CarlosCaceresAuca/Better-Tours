# BetterTours · Viticultura y agroturismo de Tarija

Prototipo de preparación: descubre rutas propuestas, guarda una guía sin conexión, prepara una solicitud de visita y observa interés agregado. No hay reservas confirmadas ni pagos. Seis ofertas documentadas con fuentes; fotografías ilustrativas. Ver docs/EVIDENCIA_PROBLEMA.md y docs/RUTAS_FUENTES.md.

## Arranque local

Requiere Node >=22.14 (SQLite integrado, aún experimental en Node 22).

```sh
npm install
npm run setup
npm run demo
```

Abrir http://127.0.0.1:4321/ y http://127.0.0.1:4321/organizador/.
`npm run setup` crea `.env` solo si falta. Para el panel, copiar el valor `ADMIN_TOKEN` de `.env`. No se imprime, no se publica, no se incorpora a JavaScript del navegador. Cambios en `.env` requieren reiniciar el servidor.

`npm run dev` ofrece edición Astro, pero no incluye las API ni genera el paquete offline. Para demo completa usar `npm run demo`. Tras editar, reconstruir y actualizar la guía descargada. `npm run preview` sirve únicamente la parte estática.

## Qué funciona

- Catálogo único: tarjetas, detalle, paradas y recomendación parten de `public/data/catalog.json`.
- Recomendación local por horas e interés, también offline. Seis ofertas publicadas; cuatro tienen duración y participan en el filtro por tiempo. No son rutas viales óptimas.
- Leaflet instalado localmente. Coordenadas antiguas retiradas por falta de verificación; búsqueda por nombre en Maps y guía textual disponibles.
- Guía completa bajo descarga explícita: HTML, JS, CSS, fuentes, catálogo y fotografías. El manifest se genera con hashes en cada build; instalación atómica del caché y actualización por versión. Requiere una primera descarga online y HTTPS o localhost. El navegador puede desalojar almacenamiento; la app no promete permanencia.
- El mapa de calles, Maps, WhatsApp y la IA remota requieren internet. No se descargan mapas OSM masivamente. La lista de paradas y actividades es la alternativa offline.
- Solicitudes: borrador local → envío explícito → cola si falla conexión → reintento con la página abierta → recibo del servidor. El mismo ID no crea dos solicitudes. El anfitrión aún debe confirmar por un canal externo. El panel no tiene mensajería saliente.
- Contacto: mensaje copiable; WhatsApp solo si se configura un número autorizado válido. `59170000000` está bloqueado como número de ejemplo. Hay referencias a páginas oficiales de contacto de Kohlberg y Aranjuez; no se declara convenio.
- Analítica voluntaria, cola offline y deduplicación. El servidor guarda únicamente ID aleatorio de sesión, tipo de evento, ruta, actividad y fecha. No guarda IP, GPS, teléfono, nombre ni texto del mensaje en analítica. La IP solo se usa en memoria para límites de peticiones y se descarta al vencer la ventana.
- Panel protegido: sesiones por ruta, guardados, interés en contacto, tasa de interés, actividades consultadas, solicitudes recibidas y CSV. Sin datos simulados precargados.
- Idioma inglés en el flujo principal de planificación/detalle/solicitud; la página editorial y el panel siguen en español.

## IA real, opcional y verificable

Configurar `AI_PROVIDER=gemini`, `GEMINI_API_KEY` y `GEMINI_MODEL=gemini-3.5-flash-lite` en `.env`. Integración REST generateContent con JSON estructurado. Alternativa: `AI_PROVIDER=openai`, `OPENAI_API_KEY` y `OPENAI_MODEL`. La clave queda exclusivamente en el servidor. No introducirla en archivos públicos. Sin configuración, la UI indica que la IA no está disponible y usa reglas; no se simula una respuesta de IA.

El servidor primero filtra por tiempo, envía el catálogo elegible y las preferencias estructuradas, exige JSON con IDs del catálogo y valida la respuesta. Ante timeout, error, duplicados o IDs inventados vuelve a reglas. No se envían solicitudes, fechas de viaje, identificadores de sesión ni mensajes del turista al proveedor. La explicación generada necesita revisión humana; la validación estructural no garantiza que todo su texto sea verdadero.

No se presenta este mecanismo como RAG avanzado ni fine-tuning: el catálogo pequeño se incluye directamente en contexto. La evaluación real obtuvo 6/6 tanto con reglas como con Gemini: no demuestra mejora en selección. La IA aporta una explicación contextual; su utilidad requiere evaluación con usuarios. Ver docs/IA_GEMINI.md.

## Verificación

```sh
npm run build
npm test
npm run evaluate
# Opcional: consume cuota del proveedor (seis llamadas):
node --env-file=.env scripts/evaluate.mjs --ai
```

Pruebas: límites de tiempo, validación de fechas/grupos, grounding de IDs de IA, conteo de sesiones, protección del panel, idempotencia de eventos/solicitudes, persistencia tras reiniciar, caché offline sin acceso a red y exclusión de API/panel/mapas externos del caché.

La evaluación usa seis casos sintéticos compartidos entre reglas e IA, registra aciertos de primera ruta, tiempo y tokens. No equivale a estudio con usuarios. `test-results/evaluation.json` guarda reglas; `test-results/evaluation-ai.json` guarda la ejecución con IA. Una copia de la evaluación realizada está en docs/evaluacion-gemini.json. No afirmar mejoras sin medirlas.

## Arquitectura

```text
Astro → dist estático → navegador
                     ├─ catálogo + planificador por reglas
                     ├─ Service Worker + Cache API (guía)
                     └─ localStorage (preferencias, borrador y cola consentida)
Node HTTP (mismo origen)
  ├─ POST /api/events → SQLite (IDs únicos)
  ├─ POST /api/requests → SQLite (recibos idempotentes)
  ├─ GET /api/admin/metrics → token → agregados + solicitudes
  ├─ GET /api/config → capacidades públicas, sin secretos
  └─ POST /api/recommend → filtro → Gemini (u OpenAI) → validación → reglas si falla
```

SQLite persiste en `data/bettertours.sqlite` (excluido de Git); retención de eventos y solicitudes: 30 días, limpieza al iniciar y cada hora. Hacer copias con SQLite backup/checkpoint, no copiar solo el archivo principal mientras WAL está activo. El prototipo es un solo proceso/servidor. Antes de escalar: autenticar operadores por organización, limitar acceso a sus rutas, migrar agregación SQL y almacenamiento a Postgres, proteger abuso/bots, añadir HTTPS/proxy correctamente configurado y rotación de claves. No exponer el token por HTTP fuera de localhost. Los límites en memoria no sustituyen protección distribuida.

Las métricas son descriptivas. Sesión ≠ persona; contacto ≠ reserva; solicitud ≠ visita. Muestras pequeñas, consentimiento y distinta exposición sesgan resultados. No se correlacionan solicitudes con sesiones para preservar separación de datos.

## Preparación del concurso

Consultar `docs/HACKATHON.md`: matriz de rúbrica, planteamiento del problema, evidencia por obtener, guion de demo, costos con supuestos y declaración de IA. Este trabajo se hizo antes del evento por indicación del equipo. No se crearon commits ni se fabricó historial: esta carpeta no tenía repositorio Git. Confirmar con la organización qué puede reutilizarse y construir el entregable durante las horas autorizadas.

## Fuentes técnicas y datos

- [Service Workers, MDN](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).
- [Structured Outputs, OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses).
- [Contacto oficial de Kohlberg](https://www.kohlberg.com.bo/contacto): teléfono de bodega +591 4-6636366; consultado 17/11/2026.
- [Contacto oficial de Aranjuez](https://www.vinosaranjuez.com/contacto/): formulario público; consultado 17/11/2026.
- Rutas y lugares: fuentes primarias enlazadas en el catálogo y docs/RUTAS_FUENTES.md. Imágenes heredadas: licencia pendiente de revisión; se muestran como ilustrativas.
- [Gemini generateContent](https://ai.google.dev/api/generate-content) y [precios/capa gratuita](https://ai.google.dev/gemini-api/docs/pricing).

La instalación reportó 12 avisos de seguridad en el árbol de dependencias heredado. No se aplicó una actualización mayor automática de Astro. Auditar y actualizar dependencias antes de publicar; esta entrega se mantiene local.
