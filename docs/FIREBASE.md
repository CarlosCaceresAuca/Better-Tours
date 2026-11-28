# Better Tours Â· Firebase

Proyecto indicado por el propietario: `bettertours-alfa`.
Acceso de la sesiÃ³n CLI de `galahad2ds@gmail.com` comprobado el 28/11/2026: el proyecto aparece en `firebase projects:list`.

`.firebaserc` fija exclusivamente este destino. `firebase-client.config.json` contiene la configuraciÃ³n pÃºblica de la aplicaciÃ³n web recibida del propietario; no es una credencial de administrador ni la clave privada de Gemini. No se modificÃ³ el proyecto Metanoia.

## Estado actual

La interfaz Django usa Better Tours, sin banner de demostraciÃ³n ni contraseÃ±as de acceso rÃ¡pido. Los registros con procedencia `demo` y los itinerarios que contienen esos registros quedan ocultos del directorio, resultados de IA, solicitudes y reportes. No se borraron datos. Las referencias pÃºblicas mantienen su condiciÃ³n de informaciÃ³n sin convenio ni disponibilidad confirmada.

Para ensayos locales explÃ­citos se puede establecer `BETTERTOURS_SHOW_SAMPLES=1` con DEBUG activo. La evaluaciÃ³n del asistente habilita los ejemplos solo durante su ejecuciÃ³n. Las nuevas fichas creadas por un anfitriÃ³n se registran como `registered`.

Las imÃ¡genes estÃ¡n en `rutasync/static/rutasync/images`. No se usa Cloudinary ni Firebase Storage para servirlas. `node scripts/prepare-hosting-assets.mjs` prepara los recursos estÃ¡ticos, pero no construye una aplicaciÃ³n completa independiente de Django.

## PublicaciÃ³n pendiente

ActualizaciÃ³n: se comprobÃ³ por API con la sesiÃ³n de Galahad que Email/Password y Google estÃ¡n habilitados. Dominios autorizados: localhost, bettertours-alfa.firebaseapp.com y bettertours-alfa.web.app. El propietario solicita acceso sin requisito de verificaciÃ³n de correo. La interfaz Django todavÃ­a no consume Firebase Auth; la comprobaciÃ³n no implica que la migraciÃ³n estÃ© terminada.

Cloudinary opcional: cloud name `loemlmfc`, preset `BetteTours` (nombre exacto recibido). ConfiguraciÃ³n pÃºblica guardada en `cloudinary-client.config.json`, deshabilitada hasta verificar modo unsigned y lÃ­mites. No se guardÃ³ la clave secreta compartida. Mantener fotos existentes locales y usar Cloudinary, si se habilita, para nuevas cargas de anfitriones. Un preset organiza cargas, no proporciona aislamiento de permisos entre proyectos. Configurar carpeta propia, formatos de imagen y lÃ­mite de tamaÃ±o en el preset.

No hay despliegue nuevo ni cambios en servicios remotos. El producto actual necesita Django, sesiones y una base relacional; subir Ãºnicamente HTML y recursos dejarÃ­a las operaciones sin servidor.

Se solicitÃ³ al propietario elegir entre migraciÃ³n a Firebase Auth + Firestore para Spark o alojamiento externo del backend Django. La migraciÃ³n requiere implementar y probar reglas de acceso, transacciones de cupos, grupos, respuestas de anfitriones, PDF y el acceso a Gemini sin publicar su clave privada. No se activÃ³ facturaciÃ³n.

No crear un rewrite universal a index.html para ocultar llamadas fallidas a `/api/`. No copiar `.env`, SQLite, usuarios de ejemplo ni contraseÃ±as al Hosting pÃºblico.

## Imágenes Cloudinary publicadas

Las siete fotografías del directorio se subieron a loemlmfc con el preset BetteTours sin API secret. El manifiesto rutasync/static/rutasync/cloudinary-images.json conserva URLs HTTPS, identificadores y hashes para evitar cargas duplicadas. Las fichas consumen imageUrl desde la API Django, con transformación f_auto,q_auto,c_limit,w_1400. Los originales permanecen como respaldo local.

El empaquetador ahora genera hosting-assets-cloud/ y excluye las siete fotografías ya alojadas en Cloudinary. Este paquete sigue siendo solo de recursos: no sustituye el backend ni completa la publicación Firebase. Las instrucciones anteriores de imágenes exclusivamente locales quedan reemplazadas por esta actualización.
