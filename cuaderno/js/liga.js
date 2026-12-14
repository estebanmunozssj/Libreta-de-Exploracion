/* ===== LIGA DE LA SEMANA =====
   Los amigos se juntan con un código de 6 letras. Cada uno manda sus
   puntos de la semana (js/puntos.js) y ve la tabla del grupo. Empieza
   de cero cada lunes: el que llega tarde también puede ganar.

   En el celular queda { codigo, apodo } y la última tabla, para verla
   sin señal. El servidor está en servidor/publicar.js (/liga). */

import * as blog from './publicar.js';
import { calcularLogros } from './logros.js';
import { avisar, crear, abrirDialogo, confirmar } from './avisos.js';
import { diasQuedanEnLaSemana, paraLetraJuego, plural, semanaDeTiempo } from './especies.js';

const LLAVE_LIGA = 'cuaderno-liga';
const LLAVE_TABLA = 'cuaderno-liga-tabla';
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I
const ESPERA_ENTRE_ENVIOS = 60 * 1000;
const MEDALLAS = ['🥇', '🥈', '🥉'];


/* ===== LO GUARDADO ===== */

// Si lo guardado se dañó, se hace como si no hubiera nada (no se cae el inicio)
function leerGuardado(llave) {
    try {
        return JSON.parse(localStorage.getItem(llave) || 'null');
    } catch (error) {
        localStorage.removeItem(llave);
        return null;
    }
}

function miLiga() {
    return leerGuardado(LLAVE_LIGA);
}

function tablaGuardada() {
    const tabla = leerGuardado(LLAVE_TABLA);
    // La de la semana pasada ya no sirve
    return tabla && tabla.semana === semanaDeTiempo(Date.now()) ? tabla : null;
}

function codigoNuevo() {
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), (numero) => LETRAS[numero % LETRAS.length]).join('');
}


/* ===== HABLAR CON EL SERVIDOR ===== */

let ultimoEnvio = 0;

async function enviar(liga, crearla = false) {
    const resultado = await calcularLogros();
    const respuesta = await blog.liga({
        codigo: liga.codigo,
        apodo: liga.apodo,
        crear: crearla,
        semana: semanaDeTiempo(Date.now()),
        puntos: resultado.semana.puntos,
        registros: resultado.semana.registros,
        nivel: resultado.nivel.numero
    });
    localStorage.setItem(LLAVE_TABLA, JSON.stringify({ semana: semanaDeTiempo(Date.now()), filas: respuesta.tabla }));
    ultimoEnvio = Date.now();
    return respuesta.tabla;
}

// Manda los puntos si hace rato no se mandan; sin señal, nada
async function ponerseAlDia(forzar = false) {
    const liga = miLiga();
    if (!liga || !navigator.onLine || !blog.hayServidor()) {
        return;
    }
    if (!forzar && Date.now() - ultimoEnvio < ESPERA_ENTRE_ENVIOS) {
        return;
    }
    try {
        await enviar(liga);
    } catch (error) {
        console.error(error);
    }
}


/* ===== UNA FILA ===== */

function filaDe(fila, posicion) {
    const item = crear('li', 'liga__fila');
    item.classList.toggle('liga__fila--yo', fila.yo);
    item.append(crear('span', 'liga__puesto', MEDALLAS[posicion] || `${posicion + 1}`));
    const quien = crear('span', 'liga__quien');
    quien.append(crear('span', 'liga__apodo', fila.yo ? `${fila.apodo} (usted)` : fila.apodo));
    quien.append(crear('span', 'liga__detalle', `Nivel ${fila.nivel} · ${plural(fila.registros, 'registro', 'registros')}`));
    item.append(quien);
    item.append(crear('span', 'liga__puntos', `${fila.puntos} PE`));
    return item;
}

function puestoMio(filas) {
    const posicion = filas.findIndex((cada) => cada.yo);
    return posicion === -1 ? null : posicion + 1;
}


/* ===== EN EL INICIO ===== */

const tarjeta = document.querySelector('[data-liga]');
const cajaSin = tarjeta.querySelector('[data-liga-sin]');
// "Ver tabla" y la tabla corta: dos cosas que salen solo con liga
const cajasCon = tarjeta.querySelectorAll('[data-liga-con]');
const listaCorta = tarjeta.querySelector('[data-liga-podio]');
const textoPuesto = tarjeta.querySelector('[data-liga-puesto]');

// Lo que le falta para subir un puesto: eso es lo que hace salir a buscar
function textoDelPuesto(filas, puesto) {
    const dias = diasQuedanEnLaSemana();
    const quedan = dias === 1 ? 'Hoy es el último día.' : `Quedan ${dias} días.`;
    if (!filas.length || !puesto) {
        return 'Todavía no ha sumado esta semana. ¡Arranque usted!';
    }
    if (filas.length === 1) {
        return 'Está solo en la liga: invite amigos desde «Ver tabla».';
    }
    if (puesto === 1) {
        const ventaja = filas[0].puntos - filas[1].puntos;
        return `¡Va de primero por ${ventaja} PE! ${quedan}`;
    }
    const adelante = filas[puesto - 2];
    const faltan = adelante.puntos - filas[puesto - 1].puntos + 1;
    return `Va de ${puesto} entre ${filas.length}. Con ${faltan} PE pasa a ${adelante.apodo}. ${quedan}`;
}

function pintarTarjeta() {
    const liga = miLiga();
    cajaSin.hidden = Boolean(liga);
    cajasCon.forEach((caja) => {
        caja.hidden = !liga;
    });
    if (!liga) {
        return;
    }
    const tabla = tablaGuardada();
    const filas = tabla ? tabla.filas : [];
    listaCorta.replaceChildren(...filas.slice(0, 3).map(filaDe));
    const puesto = puestoMio(filas);
    textoPuesto.textContent = textoDelPuesto(filas, puesto);
    textoPuesto.hidden = !textoPuesto.textContent;
}

export async function pintarLiga() {
    pintarTarjeta();
    await ponerseAlDia();
    pintarTarjeta();
}


/* ===== CREAR O UNIRSE ===== */

const dialogo = document.querySelector('[data-liga-dialogo]');
const formulario = dialogo.querySelector('form');
const tituloDialogo = dialogo.querySelector('[data-liga-dialogo-titulo]');
const campoCodigo = dialogo.querySelector('[data-liga-campo-codigo]');
const errorDialogo = dialogo.querySelector('[data-liga-error]');

async function entrar(crearla) {
    if (!navigator.onLine) {
        avisar('Necesita señal para entrar a una liga');
        return;
    }
    formulario.reset();
    const anterior = JSON.parse(localStorage.getItem(LLAVE_LIGA + '-apodo') || '""');
    formulario.elements.apodo.value = anterior;
    tituloDialogo.textContent = crearla ? 'Crear una liga' : 'Unirse a una liga';
    campoCodigo.hidden = crearla;
    formulario.elements.codigo.required = !crearla;
    errorDialogo.hidden = true;

    while (true) {
        if ((await abrirDialogo(dialogo)) !== 'si') {
            return;
        }
        const liga = {
            codigo: crearla ? codigoNuevo() : formulario.elements.codigo.value.trim().toUpperCase(),
            apodo: formulario.elements.apodo.value.trim()
        };
        try {
            await enviar(liga, crearla);
            localStorage.setItem(LLAVE_LIGA, JSON.stringify(liga));
            localStorage.setItem(LLAVE_LIGA + '-apodo', JSON.stringify(liga.apodo));
            avisar(crearla ? `Liga creada: ${liga.codigo}` : '¡Ya está en la liga!');
            location.hash = '#/liga';
            return;
        } catch (error) {
            // Se queda abierto para corregir el código o el apodo
            errorDialogo.textContent = error.message;
            errorDialogo.hidden = false;
        }
    }
}

tarjeta.querySelector('[data-accion="liga-crear"]').addEventListener('click', () => entrar(true));
tarjeta.querySelector('[data-accion="liga-unirse"]').addEventListener('click', () => entrar(false));


/* ===== PANTALLA DE LA TABLA (#/liga) ===== */

const textoCodigo = document.querySelector('[data-liga-codigo]');
const listaTabla = document.querySelector('[data-liga-tabla]');
const textoQuedan = document.querySelector('[data-liga-quedan]');
const textoSinSenal = document.querySelector('[data-liga-sin-senal]');

function pintarTabla() {
    const liga = miLiga();
    const tabla = tablaGuardada();
    textoCodigo.textContent = paraLetraJuego(`Código ${liga.codigo}`);
    textoQuedan.textContent = diasQuedanEnLaSemana() === 1
        ? 'Hoy es el último día: el lunes empieza de cero.'
        : `Quedan ${diasQuedanEnLaSemana()} días. El lunes empieza de cero.`;
    listaTabla.replaceChildren(...(tabla ? tabla.filas : []).map(filaDe));
}

export async function abrirLiga() {
    if (!miLiga()) {
        location.replace('#/');
        return;
    }
    pintarTabla();
    textoSinSenal.hidden = navigator.onLine;
    await ponerseAlDia(true);
    pintarTabla();
}

document.querySelector('[data-accion="liga-invitar"]').addEventListener('click', async () => {
    const liga = miLiga();
    const enlace = new URL('./', location.href).href;
    const texto = `Compita conmigo en Bitácora 🌿 Instale la app (${enlace}), toque «Tengo un código» en la Liga de la semana y escriba ${liga.codigo}`;
    if (navigator.share) {
        try {
            await navigator.share({ text: texto });
        } catch (error) {
            // Cerró el menú de compartir: no pasa nada
        }
        return;
    }
    await navigator.clipboard?.writeText(texto);
    avisar('Invitación copiada');
});

document.querySelector('[data-accion="liga-salir"]').addEventListener('click', async () => {
    const seguro = await confirmar('¿Salir de esta liga? Puede volver con el mismo código.', 'Salir');
    if (!seguro) {
        return;
    }
    localStorage.removeItem(LLAVE_LIGA);
    localStorage.removeItem(LLAVE_TABLA);
    location.hash = '#/';
});
