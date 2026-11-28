# RutaSync · aplicación logística B2B

Actualización: 28/11/2026, Bolivia. La portada turística se reemplazó por un espacio de trabajo para agencias y anfitriones. El proyecto anterior se conserva, sin migrar sus métricas de turistas a indicadores operativos.

## Arranque local

Desde la carpeta que contiene package.json:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
npm run setup
npm start
```

En este equipo el entorno virtual y la demo ya están preparados: basta npm start.
Abrir http://127.0.0.1:4321/workspace/. Esa ruta evita confundir la página nueva con una guía antigua almacenada en el navegador.

npm run setup aplica migraciones y carga registros demo de forma idempotente; no reemplaza registros existentes. npm run demo también inicia el servidor, y npm run build comprueba Django y migraciones. El frontend nuevo no requiere compilación Astro.

Cuentas locales de demostración: agencia, anfitrion, agencia2 y admin. Contraseña común: RutaSync-demo-2026. Los accesos rápidos inician sesiones reales; no son un cambio de rol en JavaScript. Son exclusivamente para una demo local: no publicar esta base con esas credenciales.

## Qué se implementó

- Django con sesiones, CSRF y permisos por organización. Administración de usuarios, organizaciones y registros con Django Admin.
- Chat arriba del directorio. Gemini interpreta la consulta y devuelve IDs validados; abajo se muestran fichas reales del registro con acciones para abrir contacto y añadir una parada.
- Búsqueda local sin IA y filtros por servicio/nombre/zona. Respuestas sin coincidencias no fabrican proveedores.
- Registro de establecimientos por anfitriones, un servicio principal y tarifa por persona en cada ficha.
- Franjas explícitas por fecha con capacidad, bloqueo y verificación de superposición.
- Grupos y constructor de itinerarios: añadir, editar, reordenar y retirar paradas; validar fecha, horario, cupo y traslado estimado.
- Envío de solicitudes idempotente, aceptación, rechazo y propuesta de otra franja desde la cuenta del anfitrión.
- Confirmación conjunta solo cuando todas las paradas están confirmadas y el recorrido es compatible.
- Historial, versiones e invalidación de confirmaciones al modificar el grupo o recorrido.
- Costos decimales, precio total/por persona, utilidad y margen sobre ventas.
- PDF con estado, versión y marca de demostración; sin costos internos ni márgenes.
- Indicadores operativos y pendientes por antigüedad.
- Copia offline de un itinerario, sin costos privados; borrador local para un nuevo grupo.

## Chat conectado al software

Ejemplo: “quiero un contacto de bicicletas”.
La IA selecciona Pedal del Valle, un registro explícitamente demo. El usuario abre su ficha, ve el contacto registrado y sus franjas, y pulsa Añadir a una experiencia. El contacto demo no es un teléfono real de un operador.

Gemini recibe consulta, hasta dos consultas anteriores y descripciones del directorio, nunca credenciales, contactos, costos internos, reservas o identidades de usuarios. No recibe las capacidades para decidir una reserva. El servidor acepta únicamente IDs existentes y una intención de navegación; el texto final y las acciones son controlados por la aplicación.

La IA no ejecuta cambios. Para consultar grupos, ofrece abrir Experiencias. La explicación de conflictos proviene de validaciones deterministas en el constructor; este MVP no incorpora un agente que modifique itinerarios ni un chat financiero.

Si falla Gemini, hay timeout o cuota agotada, se utiliza búsqueda local y se informa. Se puede desactivar Gemini. La clave existente se lee de .env en el servidor; no se copió a archivos públicos. La capa gratuita puede usar contenido para mejorar productos: no introducir información personal. No se modificó facturación.

## Datos y permisos

- 6 establecimientos ficticios de demo: bodega, destilería, restaurante, huerta, bicicletas y transporte. Horarios, contactos y tarifas están identificados como prueba.
- 13 lugares del catálogo anterior aparecen como referencias documentales, sin dueño registrado, tarifa ni disponibilidad confirmada.
- Las fotos heredadas son ilustrativas y requieren revisar sus licencias antes de publicar.
- Cada anfitrión puede modificar sus establecimientos y responder solo sus solicitudes.
- Cada agencia accede solo a sus grupos, solicitudes y finanzas.
- Los contactos de fichas se comparten entre usuarios autenticados: registrar únicamente contactos autorizados para ese directorio.
- Las respuestas API y páginas autenticadas usan no-store. El service worker no almacena API, sesiones ni administración.

## Modelo de capacidad y consistencia

Una franja representa un único conjunto de cupos para toda su duración. Si se declara 08:00–18:00 con 24 cupos, son 24 cupos compartidos entre las visitas confirmadas de esa franja, no 24 cupos renovados cada hora. Para rotación, crear franjas consecutivas más cortas, sin superposición.

Los pendientes no consumen cupos. Confirmar adquiere un bloqueo sobre la franja dentro de una transacción y vuelve a validar. PostgreSQL usa select_for_update; SQLite usa transacciones IMMEDIATE. Dos agencias compitiendo por los últimos cupos no pueden confirmarse ambas. Cancelar o volver a borrador libera cupos.

Modificar fecha, participantes, orden u horario invalida todas las paradas, una regla conservadora para evitar combinaciones inconsistentes. La versión rechaza acciones de una pantalla desactualizada. Aceptar una alternativa vuelve a borrador; requiere reenvío y confirmación. Una alternativa de otra fecha exige cambiar primero la fecha del grupo y revisar todo el itinerario.

No se calculan tiempos de tráfico: los traslados los introduce la agencia y se muestran como estimados.

## PostgreSQL y desarrollo local

La aplicación tiene migraciones Django compatibles con PostgreSQL y se probó en PostgreSQL 17.5. Para facilitar el arranque sin un servicio instalado, usa SQLite local por defecto en data/rutasync.sqlite3.

Para una instancia PostgreSQL administrada, configurar en .env:

```dotenv
POSTGRES_DB=rutasync
POSTGRES_USER=usuario_propio
POSTGRES_PASSWORD=
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=5432
```

Crear previamente la base y el usuario con permisos adecuados, luego ejecutar migrate. Cambiar la configuración no copia automáticamente los registros de SQLite; planificar una importación validada si se requiere conservar datos. No se modificaron servicios PostgreSQL existentes.

La prueba de concurrencia usó una instancia aislada en data/pg-rutasync-test, puerto 55439, solo localhost, y se detuvo al finalizar. Esa instancia usa acceso local de prueba y no es configuración de producción.

## Offline y privacidad

Desde una experiencia, Guardar consulta offline descarga una página neutra y guarda una copia del itinerario en sessionStorage de esa pestaña. Si el servidor no responde al navegar, el service worker ofrece esa consulta. También puede abrirse /offline/.

La copia muestra fecha de guardado, versión y advertencia de posible desactualización. No permite confirmar ni enviar solicitudes. El borrador se revisa al recuperar conexión; no se envía automáticamente.

Cerrar sesión elimina las copias locales y avisa a otras pestañas abiertas mediante BroadcastChannel. Cambiar de usuario también limpia las copias de la pestaña. No son almacenamiento cifrado ni persistencia garantizada: dependen del navegador y se descartan al cerrar la sesión/pestaña.

## Pruebas

```powershell
npm run build
npm test
.\.venv\Scripts\python.exe rutasync/manage.py evaluate_assistant
# Opcional: consume cuota de Gemini
.\.venv\Scripts\python.exe rutasync/manage.py evaluate_assistant --ai
```

La suite incluye permisos, CSRF, PDF borrador/confirmado, cupos insuficientes, superposición, reenvío idempotente, alternativas, cancelación, invalidación, costos decimales, grounding y fallos de Gemini, y confirmación concurrente.

## Demo de cuatro paradas

1. Entrar Como agencia y abrir Encuentro del valle · Demo (18 personas).
2. Ver las cuatro paradas y sus horarios. Enviar solicitudes si está en borrador.
3. Salir y entrar Como anfitrión. Abrir Solicitudes, confirmar individualmente.
4. Volver como agencia: observar 4 de 4 confirmados y descargar PDF.
5. Buscar bicicletas desde el chat. Abrir Pedal del Valle: tiene 12 cupos, por lo que no puede atender a un grupo de 18. Añadirlo a un grupo de prueba permite ver el conflicto antes del envío.
6. Revisar costos y reportes. Explicar que los datos son del ensayo, no actividad turística real.

El recorrido precargado quedó confirmado durante la comprobación visual del 28/11. Para repetir desde cero, crear otro grupo en otra franja/fecha o editar el existente sabiendo que vuelve a borrador.

## Alcance y pendientes

Este es un MVP local funcional, no una operación comercial desplegada. Un servicio principal por establecimiento y franjas por fecha; no hay calendarios semanales recurrentes, edición masiva, tarifas por temporada, correo/WhatsApp saliente, reservas en plataformas externas, pagos, suscripciones ni promociones avanzadas.

El diseño usa CSS propio adaptable y JavaScript, sin Bootstrap; no se implementó un mapa operativo porque faltan puntos de encuentro confirmados. La IA del MVP busca y orienta a fichas; no ofrece optimización vial ni decisiones autónomas.

Antes de producción: configurar Django sin DEBUG ni cuentas demo, servidor WSGI/ASGI de producción, HTTPS, correo y recuperación de cuentas, privilegios de base de datos, backups, límites distribuidos, política de retención, revisión de licencias y datos autorizados. El límite de llamadas al modelo es por usuario y proceso, no presupuesto global.

La evidencia anterior sobre promoción no valida por sí sola P4/P5. Hace falta observar coordinación real, tiempos de respuesta y disposición a pagar de agencias. Mantener la declaración de Codex para desarrollo y Gemini para búsqueda; este trabajo sigue siendo preparación previa o externa al evento según corresponda a su reglamento.

