/* ===== EL SERVIDOR DEL CUADERNO =====
   Corre en Cloudflare. Es el único que tiene la llave de GitHub: el
   celular nunca la ve.

   GitHub (liviano, con historial): datos/indice.json,
   datos/salidas/ID.json y los dibujos img/salidas/ID/HALLAZGO.svg.
   R2 (fotos, sin historial): salidas/ID/HUELLA.webp, servidas en GET /f/…

   Las rutas las arma este servidor con el id y la huella de cada foto;
   el celular nunca las manda, así nadie puede escribir en otro lado.
   Variables y secretos: ver wrangler.toml e INSTALAR.md. */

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
const RUTA_FOTO = /^\/f\/([a-z0-9]{6,24})\/([0-9a-f]{40})\.(webp|jpg)$/;
const FORMATOS = { webp: 'image/webp', jpg: 'image/jpeg' };


/* ===== ENTRADA ===== */

export default {
    async fetch(pedido, entorno) {
        const cabeceras = cabecerasCors(pedido, entorno);

        if (pedido.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: cabeceras });
        }

        const direccion = new URL(pedido.url);
        const ruta = direccion.pathname;

        // Las fotos se ven sin clave (cualquiera que lea el blog)
        if (pedido.method === 'GET' || pedido.method === 'HEAD') {
            return servirFoto(ruta, pedido, entorno);
        }

        if (pedido.method !== 'POST') {
            return responder({ error: 'Solo POST' }, 405, cabeceras);
        }

        let datos;
        try {
            datos = await pedido.json();
        } catch (error) {
            return responder({ error: 'Lo que llegó no es JSON' }, 400, cabeceras);
        }

        // La liga de la semana es de todos: no pide clave (ver abajo)
        if (ruta === '/liga') {
            try {
                return responder({ ok: true, ...(await liga(datos, entorno)) }, 200, cabeceras);
            } catch (error) {
                return responder({ error: error.message }, error.estado || 500, cabeceras);
            }
        }

        // Modo amigos: reconocer sin clave, con límite diario (ver abajo)
        if (ruta === '/reconocer' && !datos.clave) {
            try {
                return responder({ ok: true, ...(await reconocerDeAmigo(datos, entorno)) }, 200, cabeceras);
            } catch (error) {
                return responder({ error: error.message }, error.estado || 500, cabeceras);
            }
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
                return responder({ ok: true, ...(await revisar(datos.id, datos.shas, entorno)) }, 200, cabeceras);
            }
            if (ruta === '/subir') {
                return responder({ ok: true, ...(await subir(datos.id, datos.archivos, entorno)) }, 200, cabeceras);
            }
            if (ruta === '/publicar') {
                const resultado = await publicar(datos.salida, entorno, entorno.FOTOS_URL || direccion.origin);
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


/* ===== MODO AMIGOS =====
   Los amigos usan la app sin la clave: solo pueden reconocer, nunca
   publicar. Para que no se gasten la cuota de Pl@ntNet (500 al día
   gratis) ni plata en Claude:
   - un tope por día para todos juntos y otro por celular
   - el conteo vive en R2 (uso-amigos/AAAA-MM-DD.json), hora de Colombia
   - solo plantas, salvo que AMIGOS_CON_CLAUDE = "si" en wrangler.toml
   Si dos piden al mismo tiempo el conteo puede perder uno: no importa. */

const APARATO_VALIDO = /^[a-z0-9]{8,32}$/;

function hoyEnColombia() {
    return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function reconocerDeAmigo(datos, entorno) {
    const aparato = typeof datos.aparato === 'string' ? datos.aparato : '';
    if (!APARATO_VALIDO.test(aparato)) {
        throw falla('Actualice la app para reconocer');
    }

    const conClaude = entorno.AMIGOS_CON_CLAUDE === 'si' && Boolean(entorno.ANTHROPIC_API_KEY);
    if (!conClaude && datos.tipo !== 'planta') {
        throw falla('Por ahora la app reconoce plantas. Lo demás, adivínelo y anótelo.', 422);
    }

    const topeDia = Number(entorno.AMIGOS_POR_DIA) || 150;
    const topeAparato = Number(entorno.AMIGOS_POR_CELULAR) || 15;
    const llave = `uso-amigos/${hoyEnColombia()}.json`;
    const guardado = await entorno.FOTOS.get(llave);
    const uso = guardado ? await guardado.json() : { total: 0, aparatos: {} };

    if ((uso.aparatos[aparato] || 0) >= topeAparato) {
        throw falla(`Ya usó sus ${topeAparato} reconocimientos de hoy. Mañana hay más; mientras tanto, adivine.`, 429);
    }
    if (uso.total >= topeDia) {
        throw falla('Por hoy se acabaron los reconocimientos para todos. Mañana hay más.', 429);
    }

    // Se cuenta antes de preguntar: el pedido a Pl@ntNet gasta igual
    uso.total += 1;
    uso.aparatos[aparato] = (uso.aparatos[aparato] || 0) + 1;
    await entorno.FOTOS.put(llave, JSON.stringify(uso), {
        httpMetadata: { contentType: 'application/json' }
    });

    return reconocer(datos, conClaude ? entorno : { ...entorno, ANTHROPIC_API_KEY: '' });
}


/* ===== LIGA DE LA SEMANA =====
   Un grupo de amigos comparte un código (6 letras). Cada celular manda
   sus puntos de la semana y recibe la tabla del grupo. Empieza de cero
   cada lunes, así el que llega tarde también puede ganar.
   Vive en R2: liga/CODIGO/SEMANA.json. Sin clave, entonces con topes:
   nadie hace 5.000 puntos en una semana caminando. */

const CODIGO_LIGA = /^[A-HJ-NP-Z2-9]{6}$/;
const MAX_MIEMBROS = 50;

// Ligas abiertas a todo el que vea los videos: código fijo con nombre
// (por eso puede llevar O), existen siempre y caben muchos más.
// Si se agrega una aquí, agregarla también en cuaderno/js/liga.js.
const LIGAS_PUBLICAS = {
    YOTOCO: { miembros: 3000 }
};
// En una liga grande se manda el top y la fila de cada uno, no las 3.000
const FILAS_ARRIBA = 25;
const MAX_REGISTROS_SEMANA = 150;
// Un registro da 90 PE como mucho, más 20 si su ruta cumplió el reto, y
// las misiones 90 a la semana (cuaderno/js/puntos.js): más que eso es
// trampa. Si cambian, cambiar aquí.
const MAX_PE_REGISTRO = 110;
const PE_MISIONES = 90;

// La misma cuenta del cuaderno (especies.js): semanas que empiezan el lunes
function semanaEnColombia() {
    const dia = Math.floor((Date.now() - 5 * 60 * 60 * 1000) / 86400000);
    return Math.floor((dia + 3) / 7);
}

function apodoValido(texto) {
    const limpio = String(texto || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
    if (limpio.length < 2) {
        throw falla('Escriba un apodo de 2 letras o más');
    }
    return limpio;
}

function enteroEntre(valor, minimo, maximo) {
    const numero = Math.floor(Number(valor));
    return Number.isFinite(numero) ? Math.min(maximo, Math.max(minimo, numero)) : minimo;
}

async function liga(datos, entorno) {
    const codigo = String(datos.codigo || '').trim().toUpperCase();
    const publica = Object.hasOwn(LIGAS_PUBLICAS, codigo) ? LIGAS_PUBLICAS[codigo] : null;
    if (!publica && !CODIGO_LIGA.test(codigo)) {
        throw falla('Ese código no existe. Son 6 letras y números.');
    }
    const aparato = typeof datos.aparato === 'string' ? datos.aparato : '';
    if (!APARATO_VALIDO.test(aparato)) {
        throw falla('Actualice la app para jugar la liga');
    }

    // La semana la manda el celular (hora local), pero solo se acepta
    // la de ahora o la vecina (por si el lunes llega a medianoche)
    const semana = enteroEntre(datos.semana, 0, 99999);
    if (Math.abs(semana - semanaEnColombia()) > 1) {
        throw falla('Revise la fecha del celular');
    }

    const llave = `liga/${codigo}/${semana}.json`;
    const guardada = await entorno.FOTOS.get(llave);
    const tabla = guardada ? await guardada.json() : { miembros: {} };

    // Unirse a una liga que no existe: solo si es para crearla
    // (las públicas existen siempre; con su código no se crea una privada)
    if (publica && datos.crear) {
        throw falla('Ese código ya es de una liga pública', 409);
    }
    if (!publica && !guardada && !datos.crear && !(await ligaExiste(codigo, entorno))) {
        throw falla('No hay ninguna liga con ese código. Revíselo con quien se lo pasó.', 404);
    }

    if (!datos.soloVer) {
        const cupo = publica ? publica.miembros : MAX_MIEMBROS;
        if (!tabla.miembros[aparato] && Object.keys(tabla.miembros).length >= cupo) {
            throw falla('Esta liga ya está llena', 409);
        }
        const registros = enteroEntre(datos.registros, 0, MAX_REGISTROS_SEMANA);
        tabla.miembros[aparato] = {
            apodo: apodoValido(datos.apodo),
            puntos: enteroEntre(datos.puntos, 0, registros * MAX_PE_REGISTRO + PE_MISIONES),
            registros,
            nivel: enteroEntre(datos.nivel, 1, 999),
            cuando: Date.now()
        };
        await entorno.FOTOS.put(llave, JSON.stringify(tabla), {
            httpMetadata: { contentType: 'application/json' }
        });
        // Marca de que la liga existe, para las semanas siguientes
        if (!guardada && !publica) {
            await entorno.FOTOS.put(`liga/${codigo}/existe`, '1');
        }
    }

    const filas = Object.entries(tabla.miembros)
        .map(([id, cada]) => ({ apodo: cada.apodo, puntos: cada.puntos, registros: cada.registros, nivel: cada.nivel, yo: id === aparato }))
        .sort((a, b) => b.puntos - a.puntos || b.registros - a.registros)
        .map((fila, posicion) => ({ ...fila, puesto: posicion + 1 }));

    // El top, más el que va justo adelante de uno (al que hay que pasar) y uno
    const mia = filas.findIndex((fila) => fila.yo);
    const recortada = filas.filter((fila, posicion) =>
        posicion < FILAS_ARRIBA || (mia !== -1 && (posicion === mia || posicion === mia - 1)));
    return { semana, total: filas.length, publica: Boolean(publica), tabla: recortada };
}

async function ligaExiste(codigo, entorno) {
    return Boolean(await entorno.FOTOS.get(`liga/${codigo}/existe`));
}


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
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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
   - el JSON público de la salida (con la dirección de cada foto)
   - la lista de dibujos que van a GitHub
   - las huellas de las fotos que usa (las demás se borran de R2)
   enR2: huella → nombre en R2, de las fotos que ya se subieron. */

function armarSalida(salida, enR2, baseFotos) {
    if (!salida || !ID_VALIDO.test(salida.id)) {
        throw falla('La salida no tiene un número válido');
    }
    const hallazgos = Array.isArray(salida.hallazgos) ? salida.hallazgos : [];
    if (hallazgos.length > MAX_HALLAZGOS) {
        throw falla(`Máximo ${MAX_HALLAZGOS} hallazgos por salida`);
    }

    const carpeta = `img/salidas/${salida.id}`;
    const archivos = [];
    const usadas = new Set();

    // Dirección pública de una foto subida; si no está en R2, no se publica
    const direccionFoto = (sha) => {
        if (!SHA_VALIDO.test(sha || '')) {
            throw falla('Falta la huella de una foto');
        }
        const nombre = enR2.get(sha);
        if (!nombre) {
            throw falla('Falta subir una foto. Intente publicar otra vez.', 409);
        }
        usadas.add(sha);
        return `${baseFotos}/f/${nombre.slice('salidas/'.length)}`;
    };

    const publicos = hallazgos.map((hallazgo) => {
        if (!ID_VALIDO.test(hallazgo.id)) {
            throw falla('Un hallazgo no tiene un número válido');
        }
        const fotos = Array.isArray(hallazgo.fotos) ? hallazgo.fotos.slice(0, MAX_FOTOS) : [];

        // Cada foto llega con su huella (ya subida a R2 con /subir)
        const fotosPublicas = fotos.map((foto) => ({
            foto: direccionFoto(foto.sha),
            miniatura: direccionFoto(foto.shaMiniatura),
            ancho: numero(foto.ancho),
            alto: numero(foto.alto)
        }));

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

    return { publica, archivos, carpeta, usadas };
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


/* ===== R2: LAS FOTOS =====
   Cada foto se llama por su huella: si llega dos veces, es el mismo
   archivo. Van en una carpeta por salida para poder borrarlas juntas. */

function carpetaR2(id) {
    if (!ID_VALIDO.test(id || '')) {
        throw falla('Número de salida no válido');
    }
    return `salidas/${id}/`;
}

// Huella → nombre completo, de todo lo que hay en la carpeta de la salida
async function fotosEnR2(entorno, id) {
    const prefijo = carpetaR2(id);
    const hay = new Map();
    let cursor;
    do {
        const pagina = await entorno.FOTOS.list({ prefix: prefijo, cursor });
        pagina.objects.forEach((objeto) => {
            hay.set(objeto.key.slice(prefijo.length).split('.')[0], objeto.key);
        });
        cursor = pagina.truncated ? pagina.cursor : undefined;
    } while (cursor);
    return hay;
}

async function borrarDeR2(entorno, nombres) {
    for (let i = 0; i < nombres.length; i += 1000) {
        await entorno.FOTOS.delete(nombres.slice(i, i + 1000));
    }
}

// La misma huella que calcula el celular (SHA-1 al estilo de git)
async function huellaGit(bytes) {
    const cabeza = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const todo = new Uint8Array(cabeza.length + bytes.length);
    todo.set(cabeza);
    todo.set(bytes, cabeza.length);
    const resumen = await crypto.subtle.digest('SHA-1', todo);
    return Array.from(new Uint8Array(resumen), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Solo entran fotos de verdad: se mira cómo empieza el archivo
function formatoDe(bytes) {
    const letras = (desde, hasta) => String.fromCharCode(...bytes.slice(desde, hasta));
    if (letras(0, 4) === 'RIFF' && letras(8, 12) === 'WEBP') {
        return 'webp';
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
        return 'jpg';
    }
    return null;
}

async function servirFoto(ruta, pedido, entorno) {
    const partes = RUTA_FOTO.exec(ruta);
    if (!partes) {
        return new Response('No existe', { status: 404 });
    }
    const [, id, sha, extension] = partes;

    // El nombre es la huella: si el navegador ya la tiene, es la misma
    if (pedido.headers.get('If-None-Match') === `"${sha}"`) {
        return new Response(null, { status: 304, headers: { ETag: `"${sha}"` } });
    }

    const objeto = await entorno.FOTOS.get(`salidas/${id}/${sha}.${extension}`);
    if (!objeto) {
        return new Response('No existe', { status: 404 });
    }
    return new Response(pedido.method === 'HEAD' ? null : objeto.body, {
        headers: {
            'Content-Type': FORMATOS[extension],
            'Content-Length': String(objeto.size),
            // Nunca cambia (si cambia la foto, cambia la huella): un año en caché
            'Cache-Control': 'public, max-age=31536000, immutable',
            ETag: `"${sha}"`,
            'Access-Control-Allow-Origin': '*'
        }
    });
}


/* ===== 1. REVISAR =====
   De las huellas que manda el celular, ¿cuáles no están en R2? */

async function revisar(id, shas, entorno) {
    if (!Array.isArray(shas) || shas.length > MAX_HALLAZGOS * MAX_FOTOS * 2
        || shas.some((sha) => !SHA_VALIDO.test(sha))) {
        throw falla('Huellas no válidas');
    }
    const hay = await fotosEnR2(entorno, id);
    return { faltan: [...new Set(shas)].filter((sha) => !hay.has(sha)) };
}


/* ===== 2. SUBIR FOTOS =====
   Hasta 20 por pedido, directo a R2. Devuelve la huella de cada una
   (el celular revisa que sea la misma que calculó). */

async function subir(id, archivos, entorno) {
    const prefijo = carpetaR2(id);
    if (!Array.isArray(archivos) || archivos.length === 0 || archivos.length > MAX_POR_TANDA) {
        throw falla(`Se suben entre 1 y ${MAX_POR_TANDA} fotos por vez`);
    }
    const shas = [];

    for (const base64 of archivos) {
        if (typeof base64 !== 'string' || bytesDe(base64) > MAX_BYTES_FOTO) {
            throw falla('Una foto pesa demasiado o llegó dañada');
        }
        let bytes;
        try {
            bytes = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
        } catch (error) {
            throw falla('Una foto llegó dañada');
        }
        const extension = formatoDe(bytes);
        if (!extension) {
            throw falla('Solo se suben fotos WebP o JPG');
        }
        const sha = await huellaGit(bytes);
        await entorno.FOTOS.put(`${prefijo}${sha}.${extension}`, bytes, {
            httpMetadata: { contentType: FORMATOS[extension] }
        });
        shas.push(sha);
    }
    return { shas };
}


/* ===== 3. PUBLICAR ===== */

async function publicar(salida, entorno, baseFotos) {
    const enR2 = await fotosEnR2(entorno, salida && salida.id);
    const { publica, archivos, carpeta, usadas } = armarSalida(salida, enR2, baseFotos);
    const api = github(entorno);

    // Dibujos y JSON: son texto, van directo en el commit.
    // Las fotos ya están en R2; en el JSON va su dirección.
    const cambios = archivos.map((archivo) => (
        { path: archivo.ruta, mode: '100644', type: 'blob', content: archivo.texto }));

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

            // Ya publicada: fuera de R2 las fotos que se quitaron.
            // Si borrar falla, la salida igual quedó bien (se borran la próxima vez).
            const sobran = [...enR2].filter(([huella]) => !usadas.has(huella)).map(([, nombre]) => nombre);
            await borrarDeR2(entorno, sobran).catch(() => {});

            const fotos = Object.fromEntries([...usadas].map((huella) => [
                huella, `${baseFotos}/f/${enR2.get(huella).slice('salidas/'.length)}`
            ]));
            return { commit: sha, archivos: archivos.length + 1, fotos, borradas: sobran.length };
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

    // Y sus fotos fuera de R2
    const enR2 = await fotosEnR2(entorno, id);
    await borrarDeR2(entorno, [...enR2.values()]);
    return { commit: sha, borradas: enR2.size };
}
