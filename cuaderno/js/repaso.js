/* ===== REPASO =====
   Tarjetas de estudio con lo que ya me encontré: sale la foto, trato
   de acordarme del nombre, miro la respuesta y digo si me la sabía.

   Cada especie cuenta una vez (aunque la haya encontrado en varias
   salidas). Se agrupa por nombre científico o, si no hay, por nombre.
   Lo que se guarda en cada hallazgo: repaso = { racha, vistas, ultima }.
   Racha = cuántas veces seguidas me la supe. Con 2 o más, "la conozco"
   y sale menos. */

import * as guardado from './guardado.js';
import { fotoGrande } from './fotos.js';

const CONOCIDA = 2;


/* ===== PIEZAS DE LA PANTALLA ===== */

const entrada = document.querySelector('[data-repaso-entrada]');
const textoCuenta = document.querySelector('[data-repaso-cuenta]');
const textoProgreso = document.querySelector('[data-repaso-progreso]');
const tarjeta = document.querySelector('[data-repaso-tarjeta]');
const imagen = document.querySelector('[data-repaso-foto]');
const respuesta = document.querySelector('[data-repaso-respuesta]');
const textoNombre = document.querySelector('[data-repaso-nombre]');
const textoCientifico = document.querySelector('[data-repaso-cientifico]');
const textoPista = document.querySelector('[data-repaso-pista]');
const textoVacio = document.querySelector('[data-repaso-vacio]');
const pieVer = document.querySelector('[data-repaso-ver]');
const pieCalificar = document.querySelector('[data-repaso-calificar]');

let especies = [];
let turno = null;
let anterior = null;
let direccion = null;


/* ===== ESPECIES =====
   Solo entra lo que tiene foto y nombre. */

function claveDe(hallazgo) {
    return (hallazgo.cientifico || hallazgo.nombre).trim().toLowerCase();
}

async function juntarEspecies() {
    const hallazgos = (await guardado.todos('hallazgos'))
        .filter((cada) => cada.nombre && cada.nombre.trim() && cada.fotos.length);

    const grupos = new Map();
    hallazgos.forEach((cada) => {
        const clave = claveDe(cada);
        if (!grupos.has(clave)) {
            grupos.set(clave, []);
        }
        grupos.get(clave).push(cada);
    });

    return [...grupos.entries()].map(([clave, grupo]) => {
        // La racha de la especie es la del hallazgo con más repasos
        const racha = Math.max(...grupo.map((cada) => cada.repaso?.racha || 0));
        return { clave, grupo, racha };
    });
}

export async function cuentaRepaso() {
    const todas = await juntarEspecies();
    return {
        total: todas.length,
        conocidas: todas.filter((cada) => cada.racha >= CONOCIDA).length
    };
}

// En el inicio: "Conozco 3 de 7 especies"
export async function pintarEntradaRepaso() {
    const { total, conocidas } = await cuentaRepaso();
    entrada.hidden = total === 0;
    textoCuenta.textContent = `Conozco ${conocidas} de ${total} ${total === 1 ? 'especie' : 'especies'}`;
}


/* ===== ESCOGER LA SIGUIENTE =====
   Las que menos sé salen más; nunca la misma dos veces seguidas. */

function escoger() {
    const posibles = especies.length > 1
        ? especies.filter((cada) => cada.clave !== anterior)
        : especies;

    const pesos = posibles.map((cada) => 1 / (1 + cada.racha * 2));
    let suerte = Math.random() * pesos.reduce((suma, peso) => suma + peso, 0);

    for (let i = 0; i < posibles.length; i++) {
        suerte -= pesos[i];
        if (suerte <= 0) {
            return posibles[i];
        }
    }
    return posibles[posibles.length - 1];
}


/* ===== PINTAR ===== */

function soltarFoto() {
    if (direccion) {
        URL.revokeObjectURL(direccion);
        direccion = null;
    }
}

function pintarProgreso() {
    const conocidas = especies.filter((cada) => cada.racha >= CONOCIDA).length;
    textoProgreso.textContent = `Conozco ${conocidas} de ${especies.length}`;
}

async function siguiente() {
    soltarFoto();
    respuesta.hidden = true;
    pieVer.hidden = false;
    pieCalificar.hidden = true;

    window.scrollTo(0, 0);
    turno = escoger();
    anterior = turno.clave;

    // Una foto al azar entre las de esa especie
    const hallazgo = turno.grupo[Math.floor(Math.random() * turno.grupo.length)];
    const fotoId = hallazgo.fotos[Math.floor(Math.random() * hallazgo.fotos.length)];
    const registro = await guardado.leer('fotos', fotoId);
    direccion = URL.createObjectURL(await fotoGrande(registro));
    imagen.src = direccion;

    const pista = hallazgo.ficha?.pistas?.[0] || hallazgo.dato || '';
    textoNombre.textContent = hallazgo.nombre;
    textoCientifico.textContent = hallazgo.cientifico || '';
    textoCientifico.hidden = !hallazgo.cientifico;
    textoPista.textContent = pista;
    textoPista.hidden = !pista;
}

// Se llama al entrar a #/repaso
export async function abrirRepaso() {
    especies = await juntarEspecies();
    anterior = null;

    const hay = especies.length > 0;
    tarjeta.hidden = !hay;
    textoVacio.hidden = hay;
    pieVer.hidden = !hay;
    pieCalificar.hidden = true;

    if (hay) {
        pintarProgreso();
        await siguiente();
    } else {
        textoProgreso.textContent = '';
    }
}

export function cerrarRepaso() {
    soltarFoto();
    imagen.removeAttribute('src');
}


/* ===== BOTONES ===== */

document.querySelector('[data-accion="repaso-ver"]').addEventListener('click', () => {
    respuesta.hidden = false;
    pieVer.hidden = true;
    pieCalificar.hidden = false;
    respuesta.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

async function calificar(meLaSabia) {
    const racha = meLaSabia ? turno.racha + 1 : 0;
    turno.racha = racha;

    // Se anota en todos los hallazgos de la especie
    for (const hallazgo of turno.grupo) {
        const anteriorRepaso = hallazgo.repaso || { vistas: 0 };
        hallazgo.repaso = { racha, vistas: anteriorRepaso.vistas + 1, ultima: Date.now() };
        await guardado.guardar('hallazgos', hallazgo);
    }

    pintarProgreso();
    await siguiente();
}

document.querySelector('[data-accion="repaso-si"]').addEventListener('click', () => calificar(true));
document.querySelector('[data-accion="repaso-no"]').addEventListener('click', () => calificar(false));
