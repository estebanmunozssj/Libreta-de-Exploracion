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

// Ligas públicas: las del canal. Mismo código en servidor/publicar.js.
export const LIGA_PUBLICA = 'YOTOCO';
const NOMBRES_PUBLICAS = { YOTOCO: 'Liga de Yotoco' };
// Un código que llega en un enlace (?liga=…) o desde la página de unirse
const CODIGO_EN_ENLACE = /^[A-Z0-9]{6}$/;
const LLAVE_PENDIENTE = 'cuaderno-liga-pendiente';

export function nombreDeLiga(codigo) {
    return NOMBRES_PUBLICAS[codigo] || `Liga ${codigo}`;
}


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
    // Las filas traen su puesto; en una liga grande no vienen todas
    const filas = respuesta.tabla.map((fila, posicion) => ({ ...fila, puesto: fila.puesto || posicion + 1 }));
    localStorage.setItem(LLAVE_TABLA, JSON.stringify({
        semana: semanaDeTiempo(Date.now()),
        total: respuesta.total || filas.length,
        filas
    }));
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

function filaDe(fila) {
    const item = crear('li', 'liga__fila');
    item.classList.toggle('liga__fila--yo', fila.yo);
    item.append(crear('span', 'liga__puesto', MEDALLAS[fila.puesto - 1] || `${fila.puesto}`));
    const quien = crear('span', 'liga__quien');
    quien.append(crear('span', 'liga__apodo', fila.yo ? `${fila.apodo} (usted)` : fila.apodo));
    quien.append(crear('span', 'liga__detalle', `Nivel ${fila.nivel} · ${plural(fila.registros, 'registro', 'registros')}`));
    item.append(quien);
    item.append(crear('span', 'liga__puntos', `${fila.puntos} PE`));
    return item;
}

function puestoMio(filas) {
    const mia = filas.find((cada) => cada.yo);
    return mia ? mia.puesto : null;
}

// Tablas guardadas antes de que las filas trajeran su puesto
function conPuestos(tabla) {
    const filas = tabla ? tabla.filas.map((fila, posicion) => ({ ...fila, puesto: fila.puesto || posicion + 1 })) : [];
    return { filas, total: (tabla && tabla.total) || filas.length };
}


/* ===== EN EL INICIO ===== */

const tarjeta = document.querySelector('[data-liga]');
const cajaSin = tarjeta.querySelector('[data-liga-sin]');
// "Ver tabla" y la tabla corta: dos cosas que salen solo con liga
const cajasCon = tarjeta.querySelectorAll('[data-liga-con]');
const listaCorta = tarjeta.querySelector('[data-liga-podio]');
const textoPuesto = tarjeta.querySelector('[data-liga-puesto]');
const tituloTarjeta = tarjeta.querySelector('#titulo-liga');

// Lo que le falta para subir un puesto: eso es lo que hace salir a buscar
function textoDelPuesto(filas, puesto, total) {
    const dias = diasQuedanEnLaSemana();
    const quedan = dias === 1 ? 'Hoy es el último día.' : `Quedan ${dias} días.`;
    if (!filas.length || !puesto) {
        return 'Todavía no ha sumado esta semana. ¡Arranque usted!';
    }
    if (total === 1) {
        return 'Está solo en la liga: invite amigos desde «Ver tabla».';
    }
    const mia = filas.find((fila) => fila.puesto === puesto);
    if (puesto === 1) {
        const segundo = filas.find((fila) => fila.puesto === 2);
        const ventaja = segundo ? mia.puntos - segundo.puntos : 0;
        return `¡Va de primero por ${ventaja} PE! ${quedan}`;
    }
    const adelante = filas.find((fila) => fila.puesto === puesto - 1);
    if (!adelante) {
        return `Va de ${puesto} entre ${total}. ${quedan}`;
    }
    const faltan = adelante.puntos - mia.puntos + 1;
    return `Va de ${puesto} entre ${total}. Con ${faltan} PE pasa a ${adelante.apodo}. ${quedan}`;
}

function pintarTarjeta() {
    const liga = miLiga();
    cajaSin.hidden = Boolean(liga);
    cajasCon.forEach((caja) => {
        caja.hidden = !liga;
    });
    if (!liga) {
        tituloTarjeta.textContent = 'Liga de la semana';
        return;
    }
    const { filas, total } = conPuestos(tablaGuardada());
    tituloTarjeta.textContent = liga.codigo in NOMBRES_PUBLICAS ? nombreDeLiga(liga.codigo) : 'Liga de la semana';
    listaCorta.replaceChildren(...filas.slice(0, 3).map(filaDe));
    const puesto = puestoMio(filas);
    textoPuesto.textContent = textoDelPuesto(filas, puesto, total);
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

// codigoFijo: la liga pública o el código que vino en un enlace
async function entrar(crearla, codigoFijo = '') {
    if (!navigator.onLine) {
        avisar('Necesita señal para entrar a una liga');
        return;
    }
    formulario.reset();
    const anterior = JSON.parse(localStorage.getItem(LLAVE_LIGA + '-apodo') || '""');
    formulario.elements.apodo.value = anterior;
    tituloDialogo.textContent = crearla ? 'Crear una liga'
        : codigoFijo ? `Entrar a la ${nombreDeLiga(codigoFijo)}` : 'Unirse a una liga';
    campoCodigo.hidden = crearla || Boolean(codigoFijo);
    formulario.elements.codigo.required = !crearla && !codigoFijo;
    formulario.elements.codigo.value = codigoFijo;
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
            avisar(crearla ? `Liga creada: ${liga.codigo}` : `¡Ya está en la ${nombreDeLiga(liga.codigo)}!`);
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
tarjeta.querySelector('[data-accion="liga-publica"]').addEventListener('click', () => entrar(false, LIGA_PUBLICA));


/* ===== ENTRAR CON UN ENLACE =====
   bitacora/?liga=YOTOCO abre la ventana con el código puesto. En Android
   la página de unirse lo deja guardado por si la instalan primero. */

export function revisarInvitacion() {
    const direccion = new URL(location.href);
    const delEnlace = (direccion.searchParams.get('liga') || '').trim().toUpperCase();
    const pendiente = localStorage.getItem(LLAVE_PENDIENTE) || '';
    localStorage.removeItem(LLAVE_PENDIENTE);

    // Se limpia la dirección: si no, cada vez que abra volvería a preguntar
    if (direccion.searchParams.has('liga')) {
        direccion.searchParams.delete('liga');
        history.replaceState(null, '', direccion.pathname + direccion.search + direccion.hash);
    }

    const codigo = CODIGO_EN_ENLACE.test(delEnlace) ? delEnlace : (CODIGO_EN_ENLACE.test(pendiente) ? pendiente : '');
    if (!codigo) {
        return;
    }
    const actual = miLiga();
    if (actual && actual.codigo === codigo) {
        location.hash = '#/liga';
        return;
    }
    entrar(false, codigo);
}


/* ===== PANTALLA DE LA TABLA (#/liga) ===== */

const textoCodigo = document.querySelector('[data-liga-codigo]');
const listaTabla = document.querySelector('[data-liga-tabla]');
const textoQuedan = document.querySelector('[data-liga-quedan]');
const textoSinSenal = document.querySelector('[data-liga-sin-senal]');
const tituloPantalla = document.querySelector('#titulo-pantalla-liga');

function pintarTabla() {
    const liga = miLiga();
    const tabla = tablaGuardada();
    textoCodigo.textContent = paraLetraJuego(`Código ${liga.codigo}`);
    tituloPantalla.textContent = liga.codigo in NOMBRES_PUBLICAS ? nombreDeLiga(liga.codigo) : 'Liga de la semana';
    textoQuedan.textContent = diasQuedanEnLaSemana() === 1
        ? 'Hoy es el último día: el lunes empieza de cero.'
        : `Quedan ${diasQuedanEnLaSemana()} días. El lunes empieza de cero.`;
    // Si entre dos filas falta gente (liga grande), va una fila de "…"
    const { filas, total } = conPuestos(tabla);
    const items = [];
    filas.forEach((fila, posicion) => {
        if (posicion > 0 && fila.puesto > filas[posicion - 1].puesto + 1) {
            items.push(crear('li', 'liga__salto', '…'));
        }
        items.push(filaDe(fila));
    });
    if (total > filas.length) {
        items.push(crear('li', 'liga__total', `${total} exploradores esta semana`));
    }
    listaTabla.replaceChildren(...items);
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
    // El enlace lleva a la página de unirse con el código ya puesto
    const enlace = new URL(`unirse.html?liga=${liga.codigo}`, location.href).href;
    const texto = `Compita conmigo en la ${nombreDeLiga(liga.codigo)} de Bitácora 🌿 Entre aquí: ${enlace}`;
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
