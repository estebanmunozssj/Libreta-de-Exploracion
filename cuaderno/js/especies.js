/* ===== ESPECIES Y SEMANAS =====
   Lo que comparten logros, misiones, premios y láminas. */

import * as guardado from './guardado.js';


/* ===== TEXTOS ===== */

function quitarTildes(texto) {
    return (texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function sinTildes(texto) {
    return quitarTildes(texto).toLowerCase().trim();
}

// Press Start 2P no tiene mayúsculas con tilde
export function paraLetraJuego(texto) {
    return quitarTildes(texto).toUpperCase();
}

export function plural(cantidad, una, varias) {
    return `${cantidad} ${cantidad === 1 ? una : varias}`;
}

// 7 → "#007"
export function numeroLamina(numero) {
    return `#${String(numero).padStart(3, '0')}`;
}


/* ===== ESPECIES ===== */

// El científico si lo hay; si no, el nombre común
export function especieDe(hallazgo) {
    return sinTildes(hallazgo.cientifico || hallazgo.nombre);
}

export function generoDe(cientifico) {
    return (cientifico || '').split(' ')[0];
}

// Basta con atinarle al género o a una palabra del nombre común.
// El servidor (reconocer.js) usa la misma regla: si cambia, cambiar las dos.
export function acerto(hallazgo) {
    const ficha = hallazgo.ficha;
    const adivinanza = sinTildes(hallazgo.adivinanza);
    if (!ficha || !ficha.encontrado || adivinanza.length < 3) {
        return false;
    }
    const genero = generoDe(sinTildes(ficha.cientifico));
    const palabras = sinTildes(ficha.nombre).split(/\s+/).filter((cada) => cada.length >= 4);
    const suyas = adivinanza.split(/\s+/);
    return (genero.length >= 4 && suyas.includes(genero))
        || palabras.some((cada) => suyas.includes(cada));
}

export function especiesDelTipo(hallazgos, tipo) {
    return new Set(hallazgos.filter((cada) => cada.tipo === tipo).map(especieDe).filter(Boolean)).size;
}

// Especie → el registro donde apareció por primera vez
export function primerasVeces(hallazgos) {
    const primeras = new Map();
    [...hallazgos]
        .sort((a, b) => (a.creado || 0) - (b.creado || 0))
        .forEach((cada) => {
            const especie = especieDe(cada);
            if (especie && !primeras.has(especie)) {
                primeras.set(especie, cada);
            }
        });
    return primeras;
}

// El número de lámina sale del orden en que fue apareciendo cada especie
export async function datosDeColeccion(hallazgo) {
    const hallazgos = await guardado.todos('hallazgos');
    const especie = especieDe(hallazgo);
    const primeras = [...primerasVeces(hallazgos).entries()];
    const posicion = primeras.findIndex(([nombre]) => nombre === especie);

    return {
        numero: posicion >= 0 ? posicion + 1 : null,
        total: primeras.length,
        primera: posicion >= 0 && primeras[posicion][1].id === hallazgo.id,
        veces: especie ? hallazgos.filter((cada) => especieDe(cada) === especie).length : 1
    };
}

export async function datosDeRuta(salida) {
    const hallazgos = await guardado.todos('hallazgos');
    return {
        deLaRuta: hallazgos.filter((cada) => cada.salidaId === salida.id),
        nuevas: [...primerasVeces(hallazgos).values()].filter((cada) => cada.salidaId === salida.id)
    };
}


/* ===== FOTOS ===== */

export function fotosDe(hallazgo) {
    return guardado.leerVarios('fotos', hallazgo.fotos || []);
}

// La foto escogida o, si no escogió, la primera
export async function portadaDe(hallazgo) {
    const id = hallazgo.portada || (hallazgo.fotos || [])[0];
    return id ? guardado.leer('fotos', id) : null;
}

// La parte (hoja, flor…) se pone al tomar la foto y no cambia,
// así que basta recordarla por la lista de fotos
const partesVistas = new Map();

export async function partesDe(hallazgo) {
    const llave = (hallazgo.fotos || []).join();
    if (!partesVistas.has(llave)) {
        const fotos = await fotosDe(hallazgo);
        partesVistas.set(llave, new Set(fotos.map((cada) => cada.parte).filter(Boolean)));
    }
    return partesVistas.get(llave);
}


/* ===== TIEMPO =====
   Semanas de lunes a domingo, en la hora del celular. */

function diaLocal(tiempo) {
    const fecha = new Date(tiempo);
    return Math.floor((tiempo - fecha.getTimezoneOffset() * 60000) / 86400000);
}

// El 1 de enero de 1970 fue jueves: +3 lo corre al lunes
export function semanaDeTiempo(tiempo) {
    return Math.floor((diaLocal(tiempo) + 3) / 7);
}

// Sirve para hallazgos (creado) y salidas (creada)
export function semanaDe(cosa) {
    return semanaDeTiempo(cosa.creado || cosa.creada || 0);
}

// Contando hoy: 7 el lunes, 1 el domingo
export function diasQuedanEnLaSemana(tiempo = Date.now()) {
    return 7 - ((diaLocal(tiempo) + 3) % 7);
}

// Días en que registró los cuatro tipos
export function diasCompletos(hallazgos) {
    const tiposPorDia = new Map();
    hallazgos.forEach((cada) => {
        const dia = diaLocal(cada.creado || 0);
        tiposPorDia.set(dia, (tiposPorDia.get(dia) || new Set()).add(cada.tipo));
    });
    return [...tiposPorDia.values()].filter((cada) => cada.size === 4).length;
}

// Las salidas de antes de las etapas no tienen el dato: se deduce
export function etapaDeSalida(salida) {
    if (salida.etapa) {
        return salida.etapa;
    }
    if (salida.horaRegreso) {
        return 'terminada';
    }
    return salida.partida || salida.horaSalida ? 'caminando' : 'antes';
}

export function horaEnMinutos(hora) {
    const [h, m] = (hora || '').split(':').map(Number);
    return Number.isFinite(h) ? h * 60 + (m || 0) : null;
}

// El dibujo viejo (SVG hecho a mano) va como imagen y no pegado en la
// página: así, si una copia trae algo raro adentro, no se ejecuta nada.
export function imagenDeDibujo(svg) {
    const imagen = document.createElement('img');
    imagen.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svg || ''))}`;
    imagen.alt = '';
    return imagen;
}
