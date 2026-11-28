import {writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
const env=new URL('../.env',import.meta.url);
try{await writeFile(env,`HOST=127.0.0.1\nPORT=4321\nADMIN_TOKEN=${randomBytes(24).toString('hex')}\nOPERATOR_WHATSAPP=\nAI_PROVIDER=gemini\nGEMINI_API_KEY=\nGEMINI_MODEL=gemini-3.5-flash-lite\nOPENAI_API_KEY=\nOPENAI_MODEL=\n`,{flag:'wx'});console.log('Configuración local creada en .env. Copia ADMIN_TOKEN desde ese archivo para acceder al panel. No publiques este archivo.');}catch(e){if(e.code==='EEXIST')console.log('.env ya existe; no se modificó.');else throw e;}
