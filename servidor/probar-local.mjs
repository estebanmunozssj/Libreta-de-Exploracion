/* ===== SERVIDOR DE PRUEBAS =====
   Corre servidor/publicar.js en el computador (http://localhost:8787)
   con un GitHub de mentiras: no toca internet ni el repositorio real.
   Lo que "publica" queda escrito en la carpeta que diga REPO_PRUEBA
   para revisarlo a mano.

   node servidor/probar-local.mjs */

import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import servidor from './publicar.js';

const PUERTO = 8787;
const CARPETA = process.env.REPO_PRUEBA || join(process.cwd(), 'repo-prueba');

const entorno = {
    DUENO: 'prueba',
    REPO: 'libreta-de-campo',
    RAMA: 'main',
    ORIGENES: 'http://localhost:8776',
    GITHUB_TOKEN: 'token-de-mentiras',
    CLAVE: 'clave-de-prueba'
};


/* ===== GITHUB DE MENTIRAS =====
   Guarda los archivos en memoria con las mismas huellas que GitHub. */

const blobs = new Map();     // huella → Buffer
const arboles = new Map();   // huella → Map(ruta → huella)
const commits = new Map();   // huella → { arbol, padre }
let rama = null;
let llamadasPorPedido = 0;

function huellaGit(buffer) {
    return createHash('sha1').update(`blob ${buffer.length}\0`).update(buffer).digest('hex');
}

function guardarBlob(buffer) {
    const sha = huellaGit(buffer);
    blobs.set(sha, buffer);
    return sha;
}

// Repositorio vacío con un README
const arbolInicial = new Map([['README.md', guardarBlob(Buffer.from('# Libreta\n'))]]);
arboles.set('arbol0', arbolInicial);
commits.set('commit0', { arbol: 'arbol0', padre: null });
rama = 'commit0';

async function escribirCarpeta(arbol) {
    await rm(CARPETA, { recursive: true, force: true });
    for (const [ruta, sha] of arbol) {
        const destino = join(CARPETA, ruta);
        await mkdir(dirname(destino), { recursive: true });
        await writeFile(destino, blobs.get(sha));
    }
}

function json(cuerpo, estado = 200) {
    return new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
}

async function githubFalso(direccion, opciones = {}) {
    llamadasPorPedido += 1;
    const url = new URL(direccion);
    const ruta = url.pathname.replace('/repos/prueba/libreta-de-campo', '');
    const metodo = opciones.method || 'GET';
    const cuerpo = opciones.body ? JSON.parse(opciones.body) : null;

    if (metodo === 'GET' && ruta === '/git/ref/heads/main') {
        return json({ object: { sha: rama } });
    }
    if (metodo === 'GET' && ruta.startsWith('/git/commits/')) {
        return json({ tree: { sha: commits.get(ruta.split('/').pop()).arbol } });
    }
    if (metodo === 'GET' && ruta.startsWith('/git/trees/')) {
        const arbol = arboles.get(ruta.split('/').pop());
        return json({ tree: [...arbol].map(([path, sha]) => ({ path, sha, type: 'blob', mode: '100644' })) });
    }
    if (metodo === 'GET' && ruta.startsWith('/git/blobs/')) {
        return json({ content: blobs.get(ruta.split('/').pop()).toString('base64') });
    }
    if (metodo === 'POST' && ruta === '/git/blobs') {
        return json({ sha: guardarBlob(Buffer.from(cuerpo.content, 'base64')) }, 201);
    }
    if (metodo === 'POST' && ruta === '/git/trees') {
        const nuevo = new Map(arboles.get(cuerpo.base_tree));
        for (const cambio of cuerpo.tree) {
            if (cambio.sha === null) {
                nuevo.delete(cambio.path);
            } else if (cambio.content !== undefined) {
                nuevo.set(cambio.path, guardarBlob(Buffer.from(cambio.content)));
            } else if (blobs.has(cambio.sha)) {
                nuevo.set(cambio.path, cambio.sha);
            } else {
                return json({ message: `tree.sha ${cambio.sha} is not a valid blob` }, 422);
            }
        }
        const sha = `arbol-${randomUUID()}`;
        arboles.set(sha, nuevo);
        return json({ sha }, 201);
    }
    if (metodo === 'POST' && ruta === '/git/commits') {
        const sha = `commit-${randomUUID()}`;
        commits.set(sha, { arbol: cuerpo.tree, padre: cuerpo.parents[0], mensaje: cuerpo.message });
        return json({ sha }, 201);
    }
    if (metodo === 'PATCH' && ruta === '/git/refs/heads/main') {
        if (commits.get(cuerpo.sha).padre !== rama) {
            return json({ message: 'Update is not a fast forward' }, 422);
        }
        rama = cuerpo.sha;
        const { arbol, mensaje } = commits.get(rama);
        await escribirCarpeta(arboles.get(arbol));
        console.log(`Commit «${mensaje}»: ${arboles.get(arbol).size} archivos en ${CARPETA}`);
        return json({ object: { sha: rama } });
    }
    return json({ message: `No simulado: ${metodo} ${ruta}` }, 404);
}

const fetchReal = globalThis.fetch;
globalThis.fetch = (direccion, opciones) => (String(direccion).startsWith('https://api.github.com/')
    ? githubFalso(String(direccion), opciones)
    : fetchReal(direccion, opciones));


/* ===== SERVIR ===== */

createServer(async (entrada, salida) => {
    const partes = [];
    for await (const parte of entrada) {
        partes.push(parte);
    }
    const pedido = new Request(`http://localhost:${PUERTO}${entrada.url}`, {
        method: entrada.method,
        headers: entrada.headers,
        body: ['GET', 'HEAD', 'OPTIONS'].includes(entrada.method) ? undefined : Buffer.concat(partes)
    });

    llamadasPorPedido = 0;
    const respuesta = await servidor.fetch(pedido, entorno);
    if (llamadasPorPedido > 0) {
        console.log(`${entrada.method} ${entrada.url} → ${respuesta.status} (${llamadasPorPedido} llamadas a GitHub; Cloudflare gratis permite 50)`);
    }

    salida.writeHead(respuesta.status, Object.fromEntries(respuesta.headers));
    salida.end(Buffer.from(await respuesta.arrayBuffer()));
}).listen(PUERTO, '127.0.0.1', () => {
    console.log(`Servidor de pruebas en http://localhost:${PUERTO} (clave: ${entorno.CLAVE})`);
});
