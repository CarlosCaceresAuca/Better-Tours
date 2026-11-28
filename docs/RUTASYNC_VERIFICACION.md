# Verificación de RutaSync

Fecha: 28 de noviembre de 2026. Entorno local de demostración.

## Pruebas automatizadas

- Django: 18 pruebas aprobadas con SQLite y las mismas 18 con PostgreSQL 17.5 en un clúster de prueba aislado, detenido al finalizar.
- Incluyen permisos entre agencias, CSRF, separación financiera, estados de solicitudes, alternativas, invalidación de confirmaciones, PDF, costos y concurrencia. Dos agencias disputando los últimos cupos producen una sola confirmación.
- Después del ajuste de relevancia local se repitieron las cuatro pruebas del asistente: aprobadas.
- `npm run build`: comprobaciones Django sin errores y sin migraciones pendientes.
- Sintaxis JavaScript comprobada para aplicación, página offline y service worker.

## Búsqueda

Cinco consultas sintéticas: contacto de bicicletas, error «contato de bici», restaurante, transporte y helicóptero inexistente. Resultado: 5/5 tanto en búsqueda local como en cinco llamadas reales a Gemini, sin fallback en estas últimas. Las respuestas Gemini tardaron aproximadamente 1,4–1,9 segundos.

Informes reproducibles: `test-results/rutasync-search-local.json` y `test-results/rutasync-search-ai.json`. Esto no demuestra precisión universal ni impacto comercial.

## Navegador

- Inicio de sesión como agencia y anfitrión.
- Consulta real a Gemini sobre bicicletas: filtró el panel a Pedal del Valle y permitió abrir contacto, servicio y cupos.
- Grupo demo de 18 personas, cuatro paradas: solicitudes enviadas y confirmadas individualmente como anfitrión. La agencia visualizó 4/4 confirmadas.
- Guardado explícito de consulta offline. Con el servidor detenido, `/offline/` mostró las cuatro paradas guardadas, fecha, versión y advertencia de información desactualizada.
- Revisión visual en escritorio (1440 px) y móvil (390 px); corregido desbordamiento horizontal del menú.

## Límites de la comprobación

No se enviaron mensajes externos ni se reservaron servicios reales. Seis proveedores operativos son ficticios y están etiquetados como demo; las referencias públicas no implican acuerdos ni disponibilidad. La prueba offline corresponde a la misma pestaña con copia previamente guardada, no a navegación completa ni reservas sin conexión.

La aplicación queda como MVP local. Se detuvieron los servidores usados para verificación. Ejecutar `npm start` para abrirla nuevamente; consultar `docs/RUTASYNC.md` para configuración y pendientes.
