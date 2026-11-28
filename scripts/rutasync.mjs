import {spawnSync,spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const python=resolve(root,process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python');
if(!existsSync(python)){console.error('Primero crea .venv e instala requirements.txt. Consulta docs/RUTASYNC.md.');process.exit(1);}
const command=process.argv[2]||'start';
const run=args=>{const r=spawnSync(python,['rutasync/manage.py',...args],{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1)};
if(command==='setup'){run(['migrate']);run(['seed_demo']);}
else if(command==='test')run(['test','core','--noinput']);
else if(command==='check'){run(['check']);run(['makemigrations','--check','--dry-run']);}
else if(command==='start'||command==='demo'){run(['migrate']);const child=spawn(python,['rutasync/manage.py','runserver','127.0.0.1:4321','--noreload'],{cwd:root,stdio:'inherit'});process.on('SIGINT',()=>child.kill());child.on('exit',code=>process.exit(code||0));}
else{console.error('Comando desconocido');process.exit(1)}

