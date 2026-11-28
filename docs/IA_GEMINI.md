# Gemini: integración y evaluación real

Fecha local: 17/11/2026. Modelo probado: gemini-3.5-flash-lite.
Proveedor configurable en el servidor; la clave queda en .env, excluido de Git y del paquete web.

## Funcionamiento

1. El turista decide si activa IA. Sin selección, la planificación usa reglas locales.
2. El servidor filtra ofertas con duración publicada que caben en las horas disponibles.
3. Envía solo tiempo, interés, idioma y catálogo elegible a generateContent, con respuesta JSON estructurada.
4. Valida IDs, duplicados y longitud de explicación. Rechaza rutas inexistentes o fuera del límite.
5. Ante error de red, timeout de 18 segundos, respuesta inválida o cuota 429, vuelve a reglas. El navegador indica si la IA se ejecutó.
6. No hay búsqueda web durante la recomendación, herramientas de pago, ajuste fino ni recuperación vectorial. No se envían contactos, fechas de viaje, mensajes, sesiones o solicitudes al modelo.

Configuración de ejemplo, sin secretos:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

Reiniciar npm start después de cambiar .env. npm run dev por sí solo no levanta la API. La disponibilidad mostrada significa “configurada”, no garantía de cuota o conexión.

## Evidencia de ejecución

[Reporte completo reproducible](evaluacion-gemini.json), generado 2026-11-18T02:35:28Z (17/11 en Bolivia). Seis preferencias sintéticas con respuestas esperadas definidas antes de las llamadas.

| Medición | Resultado observado |
|---|---|
| Reglas: primera ruta esperada | 6/6 |
| Gemini: primera ruta esperada | 6/6 |
| Llamadas de evaluación ejecutadas | 6/6 |
| IDs aceptados dentro del catálogo/tiempo | 6/6 respuestas |
| Latencia Gemini | 1.946–2.645 ms; mediana 2.259 ms |
| Tokens reportados, evaluación completa | 2.388 entrada; 620 salida |
| Ventaja demostrada en selección frente a reglas | Ninguna en esta muestra |

También hubo una llamada inicial de conectividad/generación y una comprobación desde la interfaz; no están dentro de esos seis casos.

Revisión de explicaciones: no se observaron tarifas ni reservas inventadas en los seis resultados; todas piden confirmar. Algunas usan “host”, IDs o etiquetas internas en vez de nombres naturales: mejora editorial pendiente. La respuesta en inglés conserva ciertos nombres/etiquetas en español. La validación automática de IDs **no** demuestra veracidad de todo el texto.

Estos casos son pequeños y fáciles; dos de 4 horas tienen una sola alternativa elegible. Las reglas usan etiquetas editoriales y desempate por menor duración. El “acierto” significa coincidencia con esa rúbrica, no satisfacción de turistas ni una mejor ruta física. Para defender valor añadido, probar decisiones ambiguas, revisión por un anfitrión y preferencia de usuarios por las explicaciones.

## Cuota, privacidad y costos

Google publica una capa gratuita para el modelo, con límites; los datos de esa modalidad pueden utilizarse para mejorar sus productos. Se informa en la interfaz antes de activarla. No se habilitó facturación ni se modificó la cuenta; no se auditó su estado de cobro, por lo que el éxito de una llamada no acredita por sí solo el costo facturado. El límite local de cinco peticiones/minuto por conexión no es un tope global de gasto.

No hay reintentos automáticos al proveedor ni cambio automático a un modelo de pago. La alternativa por reglas no consume tokens. Para el piloto, revisar cuota en AI Studio y conservar este respaldo; sin internet la IA remota no funciona.

Reproducción opcional (consume cuota): node --env-file=.env scripts/evaluate.mjs --ai.
La evaluación solo de reglas: npm run evaluate. Los resultados se guardan por separado para no sobrescribir la evidencia de IA con una ejecución sin IA.

## Fuentes técnicas consultadas

- [REST generateContent, Google](https://ai.google.dev/api/generate-content): systemInstruction, contents, generationConfig y esquema JSON.
- [Catálogo de modelos, Google](https://ai.google.dev/gemini-api/docs/models).
- [Precios y condiciones de la capa gratuita, Google](https://ai.google.dev/gemini-api/docs/pricing).
- Listado de modelos autenticado: HTTP 200. Generación real y validación documentadas arriba; no se guarda la clave en reportes.

La credencial fue compartida en el chat. Sustituirla en .env al cerrar las pruebas y revocar la anterior desde Google; no incluirla en diapositivas, capturas ni repositorios.

