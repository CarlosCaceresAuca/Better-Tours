# RutaSync · Coordinación de agencias y experiencias

Aplicación B2B para agencias y anfitriones de Tarija. Chat con Gemini conectado al directorio, fichas accionables, itinerarios grupales, disponibilidad, solicitudes, costos y PDF.

## Abrir la aplicación

El entorno de este equipo ya está preparado:

```powershell
npm start
```

Abrir http://127.0.0.1:4321/workspace/ y entrar con **Como agencia** o **Como anfitrión** en la demostración local. Los registros demo no representan reservas reales.

Para instalar desde cero, configurar PostgreSQL, ejecutar pruebas y conocer límites: [Guía de RutaSync](docs/RUTASYNC.md).

## Verificación

```powershell
npm run build
npm test
```

Pruebas de permisos, confirmaciones, conflictos, PDF, IA y capacidad concurrente. Resultados y alcance: [Verificación de RutaSync](docs/RUTASYNC_VERIFICACION.md).

## Proyecto anterior

Astro, Node y su catálogo se conservaron en src/, server/ y public/. Comandos: npm run legacy:dev, npm run legacy:build y npm run legacy:start. No ejecutar ambos servidores en el mismo puerto. [Documentación histórica](docs/BETTERTOURS_LEGACY.md).

La clave Gemini sigue únicamente en .env, ignorado por Git. La nueva base de demo está en data/rutasync.sqlite3, separada de los datos anteriores. No publicar credenciales, bases locales ni cuentas demo.
