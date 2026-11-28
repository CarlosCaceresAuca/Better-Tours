// Assets only: this is NOT a deployable replacement for the Django application.
import { readdir, readFile, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'rutasync/static/rutasync');
const output = path.join(root, 'hosting-assets-cloud');
const cloudImages = JSON.parse(await readFile(path.join(source, 'cloudinary-images.json'), 'utf8'));
const allowed = new Set(['.css', '.js', '.json', '.svg', '.woff2', '.jpg', '.png', '.webp']);
const files = [];
async function copy(directory, relative = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = path.join(relative, entry.name);
    if (relative === 'images' && cloudImages[entry.name]?.url) continue;
    if (entry.isSymbolicLink()) throw new Error('No se permiten enlaces simbólicos');
    if (entry.isDirectory()) { await copy(path.join(directory, entry.name), name); continue; }
    if (!allowed.has(path.extname(name))) throw new Error(`Recurso inesperado: ${name}`);
    const bytes = await readFile(path.join(directory, entry.name));
    const destination = path.join(output, 'static/rutasync', name);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.join(directory, entry.name), destination);
    files.push({ path: `static/rutasync/${name.split(path.sep).join('/')}`, bytes: bytes.length });
  }
}
await copy(source);
await writeFile(path.join(output, 'assets-manifest.json'), JSON.stringify({ scope: 'static-assets-only', files }, null, 2));
console.log(`${files.length} recursos locales preparados (${files.reduce((n,f)=>n+f.bytes,0)} bytes). Sin backend ni credenciales. No desplegar como aplicación completa.`);
