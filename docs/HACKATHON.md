# Preparación honesta para la Hackathon Regional 2026

## Restricción del evento

El material entregado exige desarrollo durante 12 horas, commits continuos, declaración de IA y congelamiento 30 minutos antes del pitch. El equipo indicó que se está adelantando: este prototipo es preparación, no evidencia de trabajo realizado durante el concurso. No cambiar fechas, fabricar commits ni presentar este código como creado durante el evento. Consultar la reutilización permitida. Tarija tiene el sector viticultura/agroturismo; las dos problemáticas oficiales específicas se anuncian al inicio. Ajustar el alcance a una de ellas.

## Planteamiento del problema

Investigación documental incorporada: [fuentes, cifras y límites](EVIDENCIA_PROBLEMA.md). El catálogo se documenta en [RUTAS_FUENTES.md](RUTAS_FUENTES.md). Las hipótesis de campo siguientes siguen pendientes.

**Situación actual a investigar:** información de experiencias vitivinícolas dispersa entre bodegas, operadores y productores; disponibilidad de conectividad durante recorridos aún por medir.

**Problema concreto candidato:** el visitante no consigue reunir y conservar información suficiente para planificar y coordinar una visita a pequeños productores; los anfitriones tienen poca evidencia sobre qué experiencias interesan antes de recibir consultas. No mezclar esta descripción con la solución al llenar el banco de problemáticas.

**Causas por validar:** información desactualizada, canales fragmentados, oferta poco documentada y conectividad desigual. **Consecuencias por medir:** tiempo de planificación, consultas abandonadas, experiencias de productores que no se encuentran. No afirmar pérdidas económicas ni ausencia de cobertura sin datos.

**Evidencia mínima propuesta:** entrevistar 3 productores, 2 operadores y 5 visitantes con consentimiento; documentar fecha/fuente, cómo reservan hoy, tiempo de planificación y obstáculos observados. Recorrer al menos un trayecto y registrar disponibilidad de datos sin guardar ubicaciones de turistas. Comparar 5 tareas con páginas/contactos actuales y con el prototipo. Es una propuesta de estudio, aún no ejecutada.

## Alcance implementado y pendientes por criterio

| Criterio | Evidencia que aporta el prototipo | Pendiente para competir |
|---|---|---|
| Demo completa, 15 | Catálogo → planificador → guía → solicitud recibida → panel persistente | Validar un itinerario con un anfitrión real y demostrar el flujo en vivo |
| Arquitectura, 10 | Componentes Astro, módulo compartido, servidor, SQLite, pruebas | Repositorio autorizado y commits auténticos durante el evento |
| Comparación sin IA, 8 | Mismas preferencias, filtro determinista, comparación UI y script | Reglas y Gemini: 6/6 casos sintéticos; evaluar utilidad con usuarios |
| IA técnica, 12 | Gemini generateContent, catálogo acotado, JSON estructurado, validación/fallback | Integración ejecutada; monitorear cuota y revisar explicaciones |
| Evaluación, 5 | 6 casos sintéticos, métricas de acierto/latencia/tokens, tests | Casos diseñados por expertos del sector y estudio con visitantes |
| Alineación, 10 | Vid, cosecha estacional, bodegas y productores | Ajustar al reto específico oficial y validar problema regional |
| Impacto, 10 | Embudo de interés y solicitudes; no inventa visitas | Medir ahorro de tiempo con usuarios y explicar supuestos |
| Pitch, 5 | Guion de demo reproducible | Ensayo de equipo, captura de respaldo |
| Preguntas, 5 | Arquitectura y límites documentados | Cada integrante debe ejecutar y explicar el flujo |
| Ética | Consentimiento, retención, ofertas con fuente y fotografías ilustrativas, humano confirma | Fuentes/autorizaciones de fotos y productores, operación real de privacidad |
| Costos/escala, 5 | Un servicio Node + SQLite, cálculo de costo de API | Cotización real de hosting/modelo, carga y respaldo |
| Adopción, 5 | Panel simple para organizadores y mensaje compartible | Responsable local, acuerdo con productores y calendario de actualización |
| Extras, hasta +5 | Guía offline e inglés en flujo principal | Ensayo de desconexión; no se reclama RAG avanzado ni mejora IA no medida |

## Guion de demo (4 minutos)

1. Explicar una dificultad documentada del visitante y otra del productor. Mostrar fuente o entrevista autorizada, no frases inventadas.
2. Elegir 8 horas y saberes familiares: mostrar Bodegas artesanales y su fuente; explicar la discrepancia de Masía pendiente de confirmación. Con 4 horas y cultivo, mostrar Aranjuez VIP: visita al viñedo, sin prometer cosecha.
3. Abrir una actividad. Activar métricas solo para esta demostración consentida. Guardar ruta y descargar guía hasta ver “lista”.
4. Simular offline con DevTools o modo avión del dispositivo de demo. Recargar: página, actividades y planificador siguen disponibles. El mapa de calles no. Preparar y enviar solicitud: queda en cola.
5. Recuperar conexión con la página abierta: se recibe una vez. El recibo no significa reserva. Copiar mensaje para coordinar; no enviar a un número de ejemplo.
6. Abrir panel con clave y actualizar. Mostrar interés, actividad y solicitud. Explicar que los datos de esta demo son interacciones del equipo, no un estudio de visitantes.
7. Si la IA está configurada, repetir las mismas preferencias con IA y presentar el archivo de evaluación; si no, reconocer la integración pendiente. No vender reglas como IA.

## Métricas y decisiones

- **Sesiones interesadas por ruta:** identificadores de sesión distintos con `route_view`. Un clic repetido en la misma sesión no aumenta la cifra.
- **Actividades consultadas:** sesiones distintas que abren el detalle de cada actividad.
- **Interés en contacto:** sesiones con consulta de ruta y preparación de mensaje o apertura de la oferta publicada; tasa = esas sesiones / sesiones con consulta. No cuenta envíos de WhatsApp como entregados.
- **Solicitudes recibidas:** IDs únicos confirmados por la API, aparte de analítica y de permiso de métricas. No dividir directamente por sesiones consentidas: son poblaciones distintas.
- **Hipótesis de mejora:** si una ruta con poca consulta concentra interés en degustación, probar destacar esa actividad y medir de nuevo con exposición comparable. No eliminar rutas ni perjudicar a pequeños productores por datos escasos.
- **No es big data todavía:** es analítica de producto con volumen pequeño. Solo escalar infraestructura cuando exista volumen y necesidad. No introducir Kafka/Spark por apariencia.

## Impacto y costos: supuestos, no resultados

Medir minutos para completar la misma tarea antes/después. Ejemplo de cálculo, no resultado: si 20 personas ahorraran 6 minutos, serían 120 minutos por semana. Reportar mediana, tamaño de muestra, fallos y condiciones; no extrapolar ingresos a partir de clics.

Modelo propuesto: acceso gratuito para turistas; panel y actualización de catálogo sostenidos por asociación de productores/operadores mediante un acuerdo transparente. Validar disposición de pago; no hay ingresos demostrados.

Costo IA mensual = consultas × (tokens de entrada × tarifa de entrada + tokens de salida × tarifa de salida) / 1.000.000. Usar las tarifas vigentes del modelo elegido y los tokens medidos por la evaluación. La selección por reglas cuesta cero llamadas. Configurar presupuesto y límites del proveedor. El servidor limita recomendaciones a cinco peticiones por minuto por dirección de conexión; no es un límite de gasto global.

Un proceso Node y SQLite bastan para un piloto pequeño, no para afirmar escala ilimitada. Antes de operación pública: HTTPS, cuentas de operadores, permisos por ruta, agregaciones SQL, backups, límites distribuidos y prueba de carga. La clave del panel no debe compartirse entre organizaciones en producción.

## Declaración de IA y autoría

Herramienta utilizada: **OpenAI Codex** para revisión, propuesta de arquitectura, implementación, pruebas y documentación de este prototipo previo al evento. El equipo aportó el proyecto original, el enfoque de Tarija, la idea offline, comunicación y analítica, y debe revisar/entender los cambios. Completar nombres, fechas y componentes finales antes de entregar. Gemini 3.5 Flash-Lite se integra en el producto para recomendar y explicar sobre el catálogo, con respaldo por reglas. Ver IA_GEMINI.md y el reporte real. El uso de Codex para programar es distinto de esa integración.

## Preguntas que todo el equipo debe poder responder

1. ¿Por qué un service worker y qué sigue necesitando internet?
2. ¿Cómo evita el recibo UUID duplicar una solicitud al reintentar?
3. ¿Por qué no llamamos “visitas” a los clics y cómo sesga el consentimiento?
4. ¿Qué datos se envían al modelo y cómo se rechaza una ruta inexistente?
5. ¿Cuándo es preferible la alternativa por reglas?
6. ¿Qué datos de productores están confirmados y quién actualiza horarios?
7. ¿Qué evidencia apoya el problema oficial y qué beneficio realmente medimos?
