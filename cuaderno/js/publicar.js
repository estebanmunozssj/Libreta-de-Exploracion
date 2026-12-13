/* ===== PUBLICAR EN EL BLOG =====
   El texto y los dibujos van a GitHub; las fotos, a Cloudflare R2.

   Qué NO sale del celular:
   - el punto de partida exacto si está en "Esconder" (va redondeado a ~200 m)
   - la ubicación de los hallazgos marcados "Esconder dónde está"
   - los datos ocultos de las fotos (se borraron al reducirlas)

   Cada foto se nombra por su huella SHA-1 (la misma de git), así solo se
   suben las que faltan. Ya publicada, las fotos grandes se borran del
   celular (queda la miniatura); al quitarla del blog, vuelven. */

import * as guardado from './guardado.js';
import { redondear } from './ubicacion.js';

const SERVIDOR_PUBLICO = 'https://libreta-cuaderno.estebandev.workers.dev';

// En el computador, el servidor de pruebas
const SERVIDOR = location.hostname === 'localhost'
    ? 'http://localhost:8787'
    : SERVIDOR_PUBLICO;

const LLAVE_CLAVE = 'cuaderno-clave';
const BYTES_POR_TANDA = 6 * 1024 * 1024;
const FOTOS_POR_TANDA = 20;

export function hayServidor() {
    return SERVIDOR !== '';
}


/* ===== LA CLAVE =====
   Se pide la primera vez; si se marca "Recordarla", queda en este celular. */

export function claveGuardada() {
    return localStorage.getItem(LLAVE_CLAVE);
}

// Con la clave guardada este celular es el del dueño: ve lo del blog.
// Sin ella es un amigo: reconoce gratis (con tope) y no publica.
export function esDueno() {
    return Boolean(claveGuardada());
}

// Un número al azar por celular, para el tope diario de los amigos
const LLAVE_APARATO = 'cuaderno-aparato';

function aparato() {
    let id = localStorage.getItem(LLAVE_APARATO);
    if (!id) {
        id = crypto.getRandomValues(new Uint32Array(3)).reduce((texto, numero) => texto + numero.toString(36), '').slice(0, 24);
        localStorage.setItem(LLAVE_APARATO, id);
    }
    return id;
}

export function guardarClave(clave) {
    localStorage.setItem(LLAVE_CLAVE, clave);
}

export function olvidarClave() {
    localStorage.removeItem(LLAVE_CLAVE);
}


/* ===== HABLAR CON EL SERVIDOR ===== */

async function llamar(direccion, cuerpo, clave) {
    let respuesta;
    try {
        respuesta = await fetch(`${SERVIDOR}${direccion}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...cuerpo, clave })
        });
    } catch (error) {
        throw new Error('No hay conexión con el servidor. Revise la señal.');
    }

    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
        const error = new Error(datos.error || `El servidor respondió ${respuesta.status}`);
        error.claveMala = respuesta.status === 401;
        // 429: se acabó el tope de hoy (modo amigos)
        error.tope = respuesta.status === 429;
        throw error;
    }
    return datos;
}

export async function probarClave(clave) {
    await llamar('/probar-clave', {}, clave);
}

// Blob → texto base64 (sin el "data:…;base64," del principio)
function base64De(blob) {
    return new Promise((resolver, fallar) => {
        const lector = new FileReader();
        lector.onload = () => resolver(String(lector.result).split(',')[1]);
        lector.onerror = () => fallar(lector.error);
        lector.readAsDataURL(blob);
    });
}

// Manda las fotos (cada una con su parte: hoja, flor…) al servidor
// y devuelve { ficha, fuente } (js/aprender.js). Sin clave = amigo.
export async function reconocer({ fotos, tipo, adivinanza, nota, fecha }, clave) {
    return llamar('/reconocer', {
        aparato: aparato(),
        tipo,
        adivinanza,
        nota,
        fecha,
        fotos: await Promise.all(fotos.map(async (cada) => ({
            formato: cada.foto.type,
            foto: await base64De(cada.foto),
            parte: cada.parte || ''
        })))
    }, clave);
}


// La liga de la semana (js/liga.js): sin clave, con el número del celular
export async function liga(cuerpo) {
    return llamar('/liga', { ...cuerpo, aparato: aparato() });
}


/* ===== HUELLAS =====
   GitHub nombra cada archivo por una huella SHA-1 de "blob TAMAÑO\0"
   + el archivo. Si el celular la calcula igual, sabe sin subir nada
   si esa foto ya está allá. */

function aHexadecimal(bytes) {
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function huellaGit(blob) {
    const contenido = new Uint8Array(await blob.arrayBuffer());
    const cabeza = new TextEncoder().encode(`blob ${contenido.length}\0`);
    const todo = new Uint8Array(cabeza.length + contenido.length);
    todo.set(cabeza);
    todo.set(contenido, cabeza.length);
    return aHexadecimal(await crypto.subtle.digest('SHA-1', todo));
}

// Las huellas se guardan con la foto para no recalcularlas cada vez
async function huellasDe(foto) {
    if (!foto.sha || !foto.shaMiniatura) {
        if (!foto.foto) {
            throw new Error('Falta una foto grande en el celular');
        }
        foto.sha = await huellaGit(foto.foto);
        foto.shaMiniatura = await huellaGit(foto.miniatura);
        await guardado.guardar('fotos', foto);
    }
    return foto;
}

// Huella corta de un texto, para saber si algo cambió desde que se publicó
function huellaTexto(texto) {
    let valor = 5381;
    for (let i = 0; i < texto.length; i += 1) {
        valor = ((valor * 33) ^ texto.charCodeAt(i)) >>> 0;
    }
    return valor.toString(36);
}


/* ===== ARMAR LA VERSIÓN PÚBLICA =====
   Devuelve { publica, archivos (huella → blob), huella }. */

function puntoPublico(punto, esconder) {
    if (!punto) {
        return null;
    }
    if (esconder) {
        return { ...redondear(punto), aproximado: true };
    }
    return { lat: punto.lat, lon: punto.lon };
}

export async function armarPaquete(salida) {
    const hallazgos = await guardado.buscar('hallazgos', 'salidaId', salida.id);
    hallazgos.sort((a, b) => a.creado - b.creado);
    const archivos = new Map();

    const publicos = [];
    for (const hallazgo of hallazgos) {
        const fotos = await guardado.leerVarios('fotos', hallazgo.fotos);

        const fotosPublicas = [];
        for (const foto of fotos) {
            await huellasDe(foto);
            // Si ya solo está en la nube, no hay nada que subir
            if (foto.foto) {
                archivos.set(foto.sha, foto.foto);
            }
            archivos.set(foto.shaMiniatura, foto.miniatura);
            fotosPublicas.push({
                sha: foto.sha,
                shaMiniatura: foto.shaMiniatura,
                tipo: (foto.foto || foto.miniatura).type === 'image/jpeg' ? 'jpg' : 'webp',
                ancho: foto.ancho,
                alto: foto.alto
            });
        }

        publicos.push({
            id: hallazgo.id,
            tipo: hallazgo.tipo,
            nombre: hallazgo.nombre,
            cientifico: hallazgo.cientifico,
            hora: hallazgo.hora,
            dato: hallazgo.dato,
            nota: hallazgo.nota,
            ubicacion: hallazgo.esconderUbicacion ? null : puntoPublico(hallazgo.ubicacion, false),
            fotos: fotosPublicas,
            portada: Math.max(0, fotos.findIndex((foto) => foto.id === hallazgo.portada)),
            dibujo: hallazgo.dibujo ? hallazgo.dibujo.svg : null
        });
    }

    const publica = {
        id: salida.id,
        numero: salida.numero,
        nombre: salida.nombre,
        fecha: salida.fecha,
        horaSalida: salida.horaSalida,
        horaRegreso: salida.horaRegreso,
        partida: puntoPublico(salida.partida, salida.esconderPartida),
        nombrePartida: salida.nombrePartida,
        destino: puntoPublico(salida.destino, false),
        nombreDestino: salida.nombreDestino,
        clima: salida.clima,
        diario: salida.diario,
        hallazgos: publicos
    };

    return { publica, archivos, huella: huellaTexto(JSON.stringify(publica)) };
}


/* ===== ¿CÓMO ESTÁ EN EL BLOG? =====
   'sin-publicar', 'al-dia' o 'con-cambios'. */

export async function estadoEnElBlog(salida) {
    if (!salida.publicacion) {
        return 'sin-publicar';
    }
    const { huella } = await armarPaquete(salida);
    return huella === salida.publicacion.huella ? 'al-dia' : 'con-cambios';
}


/* ===== PUBLICAR =====
   alAvanzar(texto) va contando qué se está haciendo. */

export async function publicar(salida, clave, alAvanzar) {
    alAvanzar('Preparando las fotos…');
    const { publica, archivos, huella } = await armarPaquete(salida);

    // 2. ¿Cuáles faltan en la nube? (las huellas de todas las fotos, aun
    //    las que el celular ya no tiene)
    const huellas = publica.hallazgos.flatMap((cada) => cada.fotos.flatMap((foto) => [foto.sha, foto.shaMiniatura]));
    const { faltan } = await llamar('/revisar', { id: publica.id, shas: huellas }, clave);
    if (faltan.some((sha) => !archivos.has(sha))) {
        throw new Error('Una foto ya no está ni en el celular ni en la nube');
    }

    // 3. Subir solo esas, en tandas que no pasen de 6 MB
    const tandas = [];
    let tanda = [];
    let peso = 0;
    faltan.forEach((sha) => {
        const tamano = archivos.get(sha).size;
        if (tanda.length > 0 && (tanda.length >= FOTOS_POR_TANDA || peso + tamano > BYTES_POR_TANDA)) {
            tandas.push(tanda);
            tanda = [];
            peso = 0;
        }
        tanda.push(sha);
        peso += tamano;
    });
    if (tanda.length > 0) {
        tandas.push(tanda);
    }

    let subidas = 0;
    for (const grupo of tandas) {
        alAvanzar(`Subiendo fotos: ${subidas} de ${faltan.length}…`);
        const contenido = await Promise.all(grupo.map((sha) => base64De(archivos.get(sha))));
        const { shas } = await llamar('/subir', { id: publica.id, archivos: contenido }, clave);

        // El servidor debe haberles puesto la misma huella que calculó el celular
        if (shas.some((sha, i) => sha !== grupo[i])) {
            throw new Error('Una foto llegó distinta a GitHub. Intente otra vez.');
        }
        subidas += grupo.length;
    }

    // 4. El commit
    alAvanzar('Guardando en el blog…');
    const resultado = await llamar('/publicar', { salida: publica }, clave);

    salida.publicacion = { cuando: Date.now(), huella, commit: resultado.commit };
    await guardado.guardar('salidas', salida);

    // 5. Ya está en la nube: fuera del celular las fotos grandes
    await soltarFotosGrandes(salida, resultado.fotos || {});
    return resultado;
}

async function fotosDeSalida(salida) {
    const hallazgos = await guardado.buscar('hallazgos', 'salidaId', salida.id);
    const ids = hallazgos.flatMap((hallazgo) => hallazgo.fotos);
    return guardado.leerVarios('fotos', ids);
}

// fotos: huella → dirección en la nube (lo devuelve /publicar)
async function soltarFotosGrandes(salida, fotos) {
    for (const foto of await fotosDeSalida(salida)) {
        if (foto.foto && fotos[foto.sha]) {
            foto.nube = fotos[foto.sha];
            foto.foto = null;
            await guardado.guardar('fotos', foto);
        }
    }
}

// Antes de quitar la salida (y sus fotos de la nube), las grandes vuelven al celular
async function traerFotosGrandes(salida, alAvanzar) {
    const faltan = (await fotosDeSalida(salida)).filter((foto) => !foto.foto && foto.nube);
    let traidas = 0;
    for (const foto of faltan) {
        alAvanzar(`Trayendo fotos: ${traidas} de ${faltan.length}…`);
        let respuesta;
        try {
            respuesta = await fetch(foto.nube);
        } catch (error) {
            throw new Error('No hay conexión para traer las fotos. Revise la señal.');
        }
        if (!respuesta.ok) {
            throw new Error('No se pudo traer una foto de la nube. No se quitó nada.');
        }
        foto.foto = await respuesta.blob();
        await guardado.guardar('fotos', foto);
        traidas += 1;
    }
}


/* ===== QUITAR DEL BLOG ===== */

export async function despublicar(salida, clave, alAvanzar = () => {}) {
    // Primero se prueba la clave: no traer fotos para nada
    await probarClave(clave);
    await traerFotosGrandes(salida, alAvanzar);
    alAvanzar('Quitando del blog…');
    await llamar('/despublicar', { id: salida.id }, clave);
    for (const foto of await fotosDeSalida(salida)) {
        if (foto.nube) {
            foto.nube = null;
            await guardado.guardar('fotos', foto);
        }
    }
    salida.publicacion = null;
    await guardado.guardar('salidas', salida);
}
