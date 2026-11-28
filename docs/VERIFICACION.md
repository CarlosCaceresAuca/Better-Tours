# Verificación · actualización del 17/11/2026 (Bolivia)

## Comprobado en esta entrega

- Build Astro correcto: 2 páginas y paquete offline de 32 recursos.
- Diez pruebas automáticas aprobadas: dominio, API HTTP, persistencia, idempotencia, autorización, filtros de duración, fuentes del catálogo, respuesta Gemini simulada, rechazo de cuota/IDs inventados y servicio de recursos sin red.
- El primer intento de la prueba HTTP falló porque el sandbox bloqueó localhost. La misma suite pasó completa al autorizar acceso local.
- Catálogo: 6 ofertas, 13 lugares, 7 fuentes enlazadas. Cuatro ofertas tienen duración; las dos restantes se excluyen del filtro temporal.
- Gemini real: autenticación correcta, generación inicial y seis casos de evaluación. Reglas 6/6 y Gemini 6/6; no hay mejora de selección demostrada. Reporte íntegro: evaluacion-gemini.json y límites en IA_GEMINI.md.
- Navegador: la guía anterior estaba almacenada. El botón de descarga actualizó los recursos; al recargar aparecieron las seis ofertas, fuentes, condiciones y establecimientos reales.
- Flujo completo en navegador: 4 horas + cultivo + IA produjo Aranjuez VIP mediante el servidor; comparación visible con reglas y latencia de 1.943 ms.
- La vista de escritorio del planificador se revisó visualmente. No se volvió a certificar todo el diseño móvil de esta nueva versión.
- Se examinaron 84 archivos de public, src, dist, docs, server, scripts y tests: ninguna coincidencia con la clave Gemini configurada. .env está excluido de Git y el servidor no lo sirve.
- No se enviaron mensajes ni solicitudes a operadores externos, no se activó analítica y no se modificó facturación de Google.
- Vista previa local detenida al terminar; iniciar con npm run demo.

## Verificación previa conservada como antecedente

En la versión anterior se probó recargar desde caché con el servidor detenido, planificar por reglas y conservar el borrador, y se revisó viewport 390 × 844. Esa prueba no demuestra navegación vial offline ni valida automáticamente cada cambio visual posterior.

## Pendientes reales

Confirmación con anfitriones, coordenadas/puntos de encuentro, licencias de imágenes, estudio con turistas/productores, prueba de modo avión y reconexión en teléfono real y actualización de dependencias heredadas antes de publicación.

Las interacciones de QA no son métricas de turismo. Los casos sintéticos de IA no son impacto comercial ni entrevistas.

