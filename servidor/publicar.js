/* ===== EL SERVIDOR DEL CUADERNO =====
   Corre en Cloudflare (gratis). Es el único que tiene la llave de
   GitHub: el celular nunca la ve. El cuaderno le manda una salida
   con su clave, y este servidor la guarda en el repositorio del blog
   en un solo commit. GitHub Pages publica el cambio en ~1 minuto.

   Qué escribe en el repositorio:
   datos/indice.json                  lista de salidas publicadas
   datos/salidas/ID.json              una salida con sus hallazgos
   img/salidas/ID/HALLAZGO-1.webp     fotos (y su -mini)
   img/salidas/ID/HALLAZGO.svg        dibujos

   Las rutas las arma este servidor a partir de los números (id),
   nunca las manda el celular: así nadie puede escribir en otro lado.

   Cloudflare gratis deja hacer 50 llamadas a GitHub por pedido.
   Por eso las fotos van aparte y en tandas:
   1. POST /revisar      el celular manda la huella (sha) de cada foto
                         y el servidor dice cuáles no están todavía
   2. POST /subir        sube las que faltan, de a 20
   3. POST /publicar     un solo commit con el JSON, los dibujos y las
                         fotos (que ya están en GitHub, se nombran por su huella)
   Una foto que ya se subió antes no se vuelve a subir.

   Otras direcciones:
   POST /probar-clave   ¿la clave está bien?
   POST /despublicar    quita una salida del blog
   POST /reconocer      dice qué es lo de la foto (reconocer.js)

   Lo que necesita en Cloudflare (ver INSTALAR.md):
   - vars:    DUENO, REPO, RAMA, ORIGENES (wrangler.toml)
   - secrets: GITHUB_TOKEN, CLAVE
              ANTHROPIC_API_KEY, PLANTNET_KEY (para reconocer) */

import { reconocer } from './reconocer.js';


/* ===== LÍMITES =====
   Para que un error (o alguien con la clave) no llene el repositorio. */

const MAX_HALLAZGOS = 40;
const MAX_FOTOS = 8;
const MAX_BYTES_FOTO = 3 * 1024 * 1024;
const MAX_BYTES_SVG = 200 * 1024;
const MAX_POR_TANDA = 20;
const SHA_VALIDO = /^[0-9a-f]{40}$/;
const ID_VALIDO = /^[a-z0-9]{6,24}$/;
const TIPOS = ['planta', 'animal', 'lugar', 'curiosa'];


/* ===== ENTRADA ===== */

export default {
    async fetch(pedido, entorno) {
        const cabeceras = cabecerasCors(pedido, entorno);

        if (pedido.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: cabeceras });
        }

        const ruta = new URL(pedido.url).pathname;

        if (pedido.method !== 'POST') {
            return responder({ error: 'Solo POST' }, 405, cabeceras);
        }

        let datos;
        try {
            datos = await pedido.json();
        } catch (error) {
            return responder({ error: 'Lo que llegó no es JSON' }, 400, cabeceras);
        }

        if (!(await claveCorrecta(datos.clave, entorno.CLAVE))) {
            // Un segundo de espera: probar claves al azar se vuelve lento
            await new Promise((resolver) => setTimeout(resolver, 1000));
            return responder({ error: 'Clave incorrecta' }, 401, cabeceras);
        }

        try {
            if (ruta === '/probar-clave') {
                return responder({ ok: true }, 200, cabeceras);
            }
            if (ruta === '/revisar') {
                return responder({ ok: true, ...(await revisar(datos.shas, entorno)) }, 200, cabeceras);
            }
            if (ruta === '/subir') {
                return responder({ ok: true, ...(await subir(datos.archivos, entorno)) }, 200, cabeceras);
            }
            if (ruta === '/publicar') {
                const resultado = await publicar(datos.salida, entorno);
                return responder({ ok: true, ...resultado }, 200, cabeceras);
            }
            if (ruta === '/reconocer') {
                return responder({ ok: true, ...(await reconocer(datos, entorno)) }, 200, cabeceras);
            }
            if (ruta === '/despublicar') {
                const resultado = await despublicar(datos.id, entorno);
                return responder({ ok: true, ...resultado }, 200, cabeceras);
            }
            return responder({ error: 'No existe esa dirección' }, 404, cabeceras);
        } catch (error) {
            const estado = error.estado || 500;
            return responder({ error: error.message }, estado, cabeceras);
        }
    }
};


/* ===== AYUDANTES ===== */

function responder(cuerpo, estado, cabeceras) {
    return new Response(JSON.stringify(cuerpo), {
        status: estado,
        headers: { ...cabeceras, 'Content-Type': 'application/json; charset=utf-8' }
    });
}

// Solo el cuaderno publicado (y el de pruebas) puede llamar al servidor
function cabecerasCors(pedido, entorno) {
    const permitidos = (entorno.ORIGENES || '').split(',').map((texto) => texto.trim());
    const origen = pedido.headers.get('Origin') || '';

    return {
        'Access-Control-Allow-Origin': permitidos.includes(origen) ? origen : permitidos[0] || '',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin'
    };
}

// Error con su número de respuesta (400 = mandaron algo mal)
function falla(mensaje, estado = 400) {
    const error = new Error(mensaje);
    error.estado = estado;
    return error;
}

// Compara las claves sin delatar con el tiempo cuántas letras acertó
async function claveCorrecta(dada, verdadera) {
    if (typeof dada !== 'string' || !verdadera) {
        return false;
    }
    const resumen = async (texto) => new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
    );
    const a = await resumen(dada);
    const b = await resumen(verdadera);
    let diferencia = 0;
    for (let i = 0; i < a.length; i += 1) {
        diferencia |= a[i] ^ b[i];
    }
    return diferencia === 0;
}

function texto(valor, largo) {
    return typeof valor === 'string' ? valor.slice(0, largo) : '';
}

function numero(valor) {
    return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

function punto(valor, nombre) {
    if (!valor || numero(valor.lat) === null || numero(valor.lon) === null) {
        return null;
    }
    const limpio = { lat: valor.lat, lon: valor.lon };
    if (nombre !== undefined) {
        limpio.nombre = texto(nombre, 80);
    }
    if (valor.aproximado) {
        limpio.aproximado = true;
    }
    return limpio;
}

// Cuánto pesa de verdad algo que viene en base64
function bytesDe(base64) {
    return Math.floor((base64.length * 3) / 4);
}

// Un SVG con scripts o enlaces no entra (el blog los muestra adentro de la página)
function svgSeguro(svg) {
    return typeof svg === 'string'
        && svg.length <= MAX_BYTES_SVG
        && svg.trimStart().startsWith('<svg')
        && !/<script|<foreignObject|\son[a-z]+\s*=|href\s*=|javascript:/i.test(svg);
}


/* ===== ARMAR LO QUE SE GUARDA =====
   Revisa todo lo que mandó el celular y arma:
   - el JSON público de la salida
   - la lista de archivos (fotos y dibujos) */

function armarSalida(salida) {
    if (!salida || !ID_VALIDO.test(salida.id)) {
        throw falla('La salida no tiene un número válido');
    }
    const hallazgos = Array.isArray(salida.hallazgos) ? salida.hallazgos : [];
    if (hallazgos.length > MAX_HALLAZGOS) {
        throw falla(`Máximo ${MAX_HALLAZGOS} hallazgos por salida`);
    }

    const carpeta = `img/salidas/${salida.id}`;
    const archivos = [];

    const publicos = hallazgos.map((hallazgo) => {
        if (!ID_VALIDO.test(hallazgo.id)) {
            throw falla('Un hallazgo no tiene un número válido');
        }
        const fotos = Array.isArray(hallazgo.fotos) ? hallazgo.fotos.slice(0, MAX_FOTOS) : [];

        // Cada foto llega con su huella (ya subida con /subir)
        const fotosPublicas = fotos.map((foto, posicion) => {
            const extension = foto.tipo === 'jpg' ? 'jpg' : 'webp';
            if (!SHA_VALIDO.test(foto.sha || '') || !SHA_VALIDO.test(foto.shaMiniatura || '')) {
                throw falla('Falta la huella de una foto');
            }
            const nombre = `${carpeta}/${hallazgo.id}-${posicion + 1}`;
            archivos.push({ ruta: `${nombre}.${extension}`, sha: foto.sha });
            archivos.push({ ruta: `${nombre}-mini.${extension}`, sha: foto.shaMiniatura });
            return {
                foto: `${nombre}.${extension}`,
                miniatura: `${nombre}-mini.${extension}`,
                ancho: numero(foto.ancho),
                alto: numero(foto.alto)
            };
        });

        let dibujo = null;
        if (hallazgo.dibujo) {
            if (!svgSeguro(hallazgo.dibujo)) {
                throw falla('El dibujo no es un SVG válido');
            }
            dibujo = `${carpeta}/${hallazgo.id}.svg`;
            archivos.push({ ruta: dibujo, texto: hallazgo.dibujo });
        }

        return {
            id: hallazgo.id,
            tipo: TIPOS.includes(hallazgo.tipo) ? hallazgo.tipo : 'curiosa',
            nombre: texto(hallazgo.nombre, 60),
            cientifico: texto(hallazgo.cientifico, 80),
            hora: texto(hallazgo.hora, 5),
            dato: texto(hallazgo.dato, 1000),
            nota: texto(hallazgo.nota, 3000),
            ubicacion: punto(hallazgo.ubicacion),
            fotos: fotosPublicas,
            portada: Math.max(0, Math.min(fotosPublicas.length - 1, numero(hallazgo.portada) || 0)),
            dibujo
        };
    });

    const publica = {
        id: salida.id,
        numero: numero(salida.numero),
        nombre: texto(salida.nombre, 60),
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(salida.fecha) ? salida.fecha : null,
        horaSalida: texto(salida.horaSalida, 5),
        horaRegreso: texto(salida.horaRegreso, 5),
        partida: punto(salida.partida, salida.nombrePartida),
        destino: punto(salida.destino, salida.nombreDestino),
        clima: salida.clima && numero(salida.clima.temperatura) !== null
            ? {
                temperatura: salida.clima.temperatura,
                descripcion: texto(salida.clima.descripcion, 40),
                hora: texto(salida.clima.hora, 5)
            }
            : null,
        diario: texto(salida.diario, 20000),
        hallazgos: publicos,
        publicada: new Date().toISOString()
    };

    return { publica, archivos, carpeta };
}


/* ===== GITHUB =====
   Se usa la "Git Data API": así todo (JSON, fotos, dibujos) entra
   en un solo commit en vez de uno por archivo. */

function github(entorno) {
    const base = `https://api.github.com/repos/${entorno.DUENO}/${entorno.REPO}`;

    return async (metodo, ruta, cuerpo) => {
        const respuesta = await fetch(`${base}${ruta}`, {
            method: metodo,
            headers: {
                Authorization: `Bearer ${entorno.GITHUB_TOKEN}`,
                Accept: 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
                'User-Agent': 'libreta-cuaderno',
                'Content-Type': 'application/json'
            },
            body: cuerpo ? JSON.stringify(cuerpo) : undefined
        });

        if (!respuesta.ok) {
            const detalle = await respuesta.text();
            throw falla(`GitHub respondió ${respuesta.status}: ${detalle.slice(0, 200)}`, 502);
        }
        return respuesta.json();
    };
}

function base64ATexto(base64) {
    const bytes = Uint8Array.from(atob(base64.replace(/\n/g, '')), (letra) => letra.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

// Lee el último commit, el árbol completo y (si se pide) el índice de salidas
async function leerRepositorio(api, entorno, conIndice = true) {
    const referencia = await api('GET', `/git/ref/heads/${entorno.RAMA}`);
    const commit = await api('GET', `/git/commits/${referencia.object.sha}`);
    const arbol = await api('GET', `/git/trees/${commit.tree.sha}?recursive=1`);

    let indice = [];
    const archivoIndice = arbol.tree.find((cada) => cada.path === 'datos/indice.json');
    if (archivoIndice && conIndice) {
        const blob = await api('GET', `/git/blobs/${archivoIndice.sha}`);
        indice = JSON.parse(base64ATexto(blob.content));
    }

    return { ultimo: referencia.object.sha, arbolBase: commit.tree.sha, rutas: arbol.tree, indice };
}

// Crea el commit con los cambios y mueve la rama hasta él
async function hacerCommit(api, entorno, repo, cambios, mensaje) {
    const arbol = await api('POST', '/git/trees', { base_tree: repo.arbolBase, tree: cambios });
    const commit = await api('POST', '/git/commits', {
        message: mensaje,
        tree: arbol.sha,
        parents: [repo.ultimo]
    });
    await api('PATCH', `/git/refs/heads/${entorno.RAMA}`, { sha: commit.sha });
    return commit.sha;
}

function textoIndice(indice) {
    indice.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    return `${JSON.stringify(indice, null, 2)}\n`;
}

// Archivos viejos de la carpeta de la salida que ya no van (foto quitada)
function borrarSobrantes(repo, carpeta, quedan) {
    return repo.rutas
        .filter((cada) => cada.type === 'blob' && cada.path.startsWith(`${carpeta}/`) && !quedan.has(cada.path))
        .map((cada) => ({ path: cada.path, mode: '100644', type: 'blob', sha: null }));
}


/* ===== 1. REVISAR =====
   De las huellas que manda el celular, ¿cuáles no están en el repositorio? */

async function revisar(shas, entorno) {
    if (!Array.isArray(shas) || shas.some((sha) => !SHA_VALIDO.test(sha))) {
        throw falla('Huellas no válidas');
    }
    const repo = await leerRepositorio(github(entorno), entorno, false);
    const hay = new Set(repo.rutas.map((cada) => cada.sha));
    return { faltan: [...new Set(shas)].filter((sha) => !hay.has(sha)) };
}


/* ===== 2. SUBIR FOTOS =====
   Hasta 20 por pedido. Devuelve la huella que GitHub le dio a cada
   una (el celular revisa que sea la misma que calculó). */

async function subir(archivos, entorno) {
    if (!Array.isArray(archivos) || archivos.length === 0 || archivos.length > MAX_POR_TANDA) {
        throw falla(`Se suben entre 1 y ${MAX_POR_TANDA} fotos por vez`);
    }
    const api = github(entorno);
    const shas = [];

    for (const base64 of archivos) {
        if (typeof base64 !== 'string' || bytesDe(base64) > MAX_BYTES_FOTO) {
            throw falla('Una foto pesa demasiado o llegó dañada');
        }
        const blob = await api('POST', '/git/blobs', { content: base64, encoding: 'base64' });
        shas.push(blob.sha);
    }
    return { shas };
}


/* ===== 3. PUBLICAR ===== */

async function publicar(salida, entorno) {
    const { publica, archivos, carpeta } = armarSalida(salida);
    const api = github(entorno);

    // Fotos: ya están en GitHub, se nombran por su huella.
    // Dibujos y JSON: son texto, van directo en el commit.
    const cambios = archivos.map((archivo) => (archivo.sha
        ? { path: archivo.ruta, mode: '100644', type: 'blob', sha: archivo.sha }
        : { path: archivo.ruta, mode: '100644', type: 'blob', content: archivo.texto }));

    const rutaSalida = `datos/salidas/${publica.id}.json`;
    cambios.push({ path: rutaSalida, mode: '100644', type: 'blob', content: `${JSON.stringify(publica, null, 2)}\n` });

    // Si otro commit entró justo en medio, se intenta una vez más
    for (let intento = 1; intento <= 2; intento += 1) {
        const repo = await leerRepositorio(api, entorno, true);

        const indice = repo.indice.filter((cada) => cada.id !== publica.id);
        indice.push({
            id: publica.id,
            numero: publica.numero,
            nombre: publica.nombre,
            fecha: publica.fecha,
            hallazgos: publica.hallazgos.length,
            archivo: rutaSalida
        });

        const quedan = new Set(archivos.map((archivo) => archivo.ruta));
        const todos = cambios.concat(
            borrarSobrantes(repo, carpeta, quedan),
            [{ path: 'datos/indice.json', mode: '100644', type: 'blob', content: textoIndice(indice) }]
        );

        try {
            const sha = await hacerCommit(api, entorno, repo, todos, `Cuaderno: ${publica.nombre || publica.id}`);
            return { commit: sha, archivos: archivos.length + 1 };
        } catch (error) {
            if (intento === 2) {
                throw error;
            }
        }
    }
    return null;
}


/* ===== QUITAR DEL BLOG ===== */

async function despublicar(id, entorno) {
    if (!ID_VALIDO.test(id || '')) {
        throw falla('Número de salida no válido');
    }
    const api = github(entorno);
    const repo = await leerRepositorio(api, entorno, true);
    const rutaSalida = `datos/salidas/${id}.json`;

    const cambios = borrarSobrantes(repo, `img/salidas/${id}`, new Set());
    if (repo.rutas.some((cada) => cada.path === rutaSalida)) {
        cambios.push({ path: rutaSalida, mode: '100644', type: 'blob', sha: null });
    }

    const indice = repo.indice.filter((cada) => cada.id !== id);
    cambios.push({ path: 'datos/indice.json', mode: '100644', type: 'blob', content: textoIndice(indice) });

    const sha = await hacerCommit(api, entorno, repo, cambios, `Cuaderno: quitar salida ${id}`);
    return { commit: sha };
}
