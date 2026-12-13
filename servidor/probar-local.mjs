/* ===== SERVIDOR DE PRUEBAS =====
   Corre servidor/publicar.js en el computador (http://localhost:8787)
   con un GitHub y un R2 de mentiras: no toca internet, ni el
   repositorio real, ni el espacio de fotos de Cloudflare.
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
    CLAVE: 'clave-de-prueba',
    // SIN_CLAUDE=1 prueba el modo de solo Pl@ntNet + Wikipedia
    ANTHROPIC_API_KEY: process.env.SIN_CLAUDE ? '' : 'llave-de-mentiras',
    PLANTNET_KEY: 'llave-de-mentiras',
    // Modo amigos: AMIGOS_POR_CELULAR=2 para probar el tope rápido
    AMIGOS_POR_CELULAR: process.env.AMIGOS_POR_CELULAR || ''
};


/* ===== R2 DE MENTIRAS =====
   Lo mismo que usa publicar.js de R2 (list, get, put, delete), en memoria. */

const r2 = new Map();   // nombre → { bytes, tipo }

entorno.FOTOS = {
    async list({ prefix = '', cursor } = {}) {
        const nombres = [...r2.keys()].filter((nombre) => nombre.startsWith(prefix)).sort();
        const desde = cursor ? Number(cursor) : 0;
        const pagina = nombres.slice(desde, desde + 1000);
        const truncated = desde + 1000 < nombres.length;
        return {
            objects: pagina.map((key) => ({ key, size: r2.get(key).bytes.length })),
            truncated,
            cursor: truncated ? String(desde + 1000) : undefined
        };
    },
    async get(nombre) {
        const objeto = r2.get(nombre);
        if (!objeto) {
            return null;
        }
        const texto = () => new TextDecoder().decode(objeto.bytes);
        return { body: objeto.bytes, size: objeto.bytes.length, text: async () => texto(), json: async () => JSON.parse(texto()) };
    },
    async put(nombre, bytes, opciones = {}) {
        // Como el R2 de verdad: acepta texto o bytes
        const datos = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes);
        r2.set(nombre, { bytes: datos, tipo: opciones.httpMetadata?.contentType });
        bytes = datos;
        console.log(`R2: guardada ${nombre} (${Math.round(bytes.length / 1024)} KB)`);
    },
    async delete(nombres) {
        [].concat(nombres).forEach((nombre) => r2.delete(nombre));
        console.log(`R2: borradas ${[].concat(nombres).length} fotos`);
    }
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

/* ===== RECONOCER DE MENTIRAS =====
   Pl@ntNet y Claude falsos: contestan siempre lo mismo, sin gastar. */

function plantnetFalso() {
    return json({
        results: [
            { score: 0.81, species: { scientificNameWithoutAuthor: 'Handroanthus chrysanthus', commonNames: ['Guayacán amarillo'], family: { scientificNameWithoutAuthor: 'Bignoniaceae' } } },
            { score: 0.07, species: { scientificNameWithoutAuthor: 'Tabebuia rosea', commonNames: ['Guayacán rosado'], family: { scientificNameWithoutAuthor: 'Bignoniaceae' } } }
        ]
    });
}

async function claudeFalso(opciones) {
    const cuerpo = JSON.parse(opciones.body);
    const pista = cuerpo.messages[0].content.at(-1).text;
    console.log(`Claude falso recibió: ${pista.replace(/\n/g, ' | ')}`);
    await new Promise((resolver) => setTimeout(resolver, 1200));

    const ficha = {
        encontrado: true,
        nombre: 'Guayacán amarillo',
        cientifico: 'Handroanthus chrysanthus',
        familia: 'Bignoniaceae',
        seguridad: 'alta',
        porQue: 'Las flores amarillas en forma de trompeta y el árbol sin hojas lo delatan.',
        pistas: [
            'Florece todo amarillo cuando está sin hojas, en tiempo seco.',
            'Hojas de 5 hojitas que salen del mismo punto, como una mano.',
            'Flores en forma de trompeta, de unos 7 cm.'
        ],
        datoCurioso: 'Florece casi todo a la vez después de unos días de lluvia tras la sequía, por eso los guayacanes de un pueblo se ponen amarillos el mismo día.',
        origen: 'nativa',
        cuidado: '',
        otrasOpciones: [
            { nombre: 'Guayacán rosado', cientifico: 'Tabebuia rosea', diferencia: 'Sus flores son rosadas o lilas, no amarillas.' }
        ],
        sobreSuAdivinanza: pista.includes('Él cree que es') ? '¡Le atinó! Es un guayacán amarillo.' : ''
    };

    return json({
        id: 'msg_prueba',
        type: 'message',
        role: 'assistant',
        model: cuerpo.model,
        content: [{ type: 'text', text: JSON.stringify(ficha) }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 }
    });
}

const fetchReal = globalThis.fetch;
globalThis.fetch = (direccion, opciones) => {
    const texto = String(direccion);
    if (texto.startsWith('https://api.github.com/')) {
        return githubFalso(texto, opciones);
    }
    if (texto.startsWith('https://my-api.plantnet.org/')) {
        return Promise.resolve(plantnetFalso());
    }
    if (texto.startsWith('https://es.wikipedia.org/')) {
        return Promise.resolve(json({
            type: 'standard',
            extract: 'Handroanthus chrysanthus, el guayacán amarillo, es un árbol de la familia Bignoniaceae nativo de América tropical. Pierde las hojas en la época seca y florece de amarillo intenso. Es el árbol nacional de Venezuela. Su madera es muy dura.'
        }));
    }
    if (texto.startsWith('https://api.anthropic.com/')) {
        return claudeFalso(opciones);
    }
    return fetchReal(direccion, opciones);
};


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
