/* ===== EL LIBRO DE REGISTROS =====
   Las cuatro tarjetas del inicio y la colección de cada tipo. */

import * as guardado from './guardado.js';
import { imagenDeDibujo, portadaDe, plural } from './especies.js';
import { ESTADO_MISTERIO } from './menus.js';
import { pintarIdeas, pintarIdeaDeHoy } from './ideas.js';
import { minutosDe, textoMinutos } from './rutas.js';


/* ===== LOS CUATRO TIPOS =====
   "curiosa" se sigue llamando así por dentro (los registros viejos),
   pero en pantalla ahora es Misterios. */

export const TIPOS = {
    planta: {
        plural: 'Plantas',
        boton: 'Escanear planta',
        ayuda: 'Árboles, flores, hojas, hongos. La app le dice qué es.',
        vacio: 'Todavía no hay plantas. Escanee la primera: la hoja o la flor de cerca.'
    },
    animal: {
        plural: 'Animales',
        boton: 'Fotografiar animal',
        ayuda: 'Aves, bichos, ranas… y qué estaban haciendo.',
        vacio: 'Todavía no hay animales. Cuando vea uno, tómele la foto.'
    },
    lugar: {
        plural: 'Lugares',
        boton: 'Fotografiar lugar',
        ayuda: 'Quebradas, miradores, rincones. Cada uno junta lo que vive cerca.',
        vacio: 'Todavía no hay lugares. Un rincón bonito, un mirador, un charco…'
    },
    curiosa: {
        plural: 'Misterios',
        boton: 'Fotografiar misterio',
        ayuda: 'Plumas, huesos, huellas, piedras raras. ¿Qué será?',
        vacio: 'Todavía no hay misterios. Una pluma, un hueso, una huella, algo que no sepa qué es…'
    }
};


/* ===== PIEZAS DE LA PANTALLA ===== */

const textoCuentaLibro = document.querySelector('[data-libro-cuenta]');
const botonAlbum = document.querySelector('[data-album]');
const rutaActivaEnlace = document.querySelector('[data-ruta-activa]');
const rutaActivaNombre = document.querySelector('[data-ruta-activa-nombre]');
const categorias = document.querySelectorAll('.categoria');
const bloqueUltimos = document.querySelector('[data-ultimos-bloque]');
const listaUltimos = document.querySelector('[data-ultimos]');

const textoCuentaTipo = document.querySelector('[data-tipo-cuenta]');
const tituloTipo = document.querySelector('[data-tipo-titulo]');
const textoAyudaTipo = document.querySelector('[data-tipo-ayuda]');
const coleccion = document.querySelector('[data-coleccion]');
const coleccionVacia = document.querySelector('[data-coleccion-vacia]');
const coleccionVaciaTexto = document.querySelector('[data-coleccion-vacia-texto]');
const textoBotonRegistrar = document.querySelector('[data-registrar-texto]');
const pantallaTipo = document.querySelector('[data-pantalla="tipo"]');

let tipoAbierto = 'planta';


/* ===== FOTOS =====
   Direcciones temporales (blob:) que se sueltan al cambiar de pantalla. */

let direcciones = [];

function direccionDe(blob) {
    const direccion = URL.createObjectURL(blob);
    direcciones.push(direccion);
    return direccion;
}

export function soltarLibro() {
    direcciones.forEach((direccion) => URL.revokeObjectURL(direccion));
    direcciones = [];
}

async function miniaturaDe(hallazgo) {
    const registro = await portadaDe(hallazgo);
    return registro ? registro.miniatura : null;
}


/* ===== UNA TARJETA =====
   Foto (o dibujo, o "?"), el nombre y una marca si la ficha está lista. */

async function tarjetaDe(hallazgo) {
    const item = document.createElement('li');

    const enlace = document.createElement('a');
    enlace.className = 'tarjeta';
    enlace.dataset.tipo = hallazgo.tipo;
    enlace.href = `#/hallazgo/${hallazgo.id}`;

    const imagen = document.createElement('span');
    imagen.className = 'tarjeta__imagen';
    const miniatura = await miniaturaDe(hallazgo);
    if (miniatura) {
        const foto = document.createElement('img');
        foto.src = direccionDe(miniatura);
        foto.alt = '';
        foto.loading = 'lazy';
        imagen.append(foto);
    } else if (hallazgo.dibujo) {
        imagen.append(imagenDeDibujo(hallazgo.dibujo.svg));
    } else {
        imagen.textContent = '?';
    }

    const nombre = document.createElement('span');
    nombre.className = 'tarjeta__nombre';
    nombre.textContent = hallazgo.nombre || '¿Qué será?';

    enlace.append(imagen, nombre);

    // Marca: ficha lista sin ver, o esperando señal
    // o, en un misterio, cómo va (misterio, pistas, resuelto)
    let marca = '';
    const estado = hallazgo.tipo === 'curiosa' ? hallazgo.detalles?.estado : '';
    if (hallazgo.ficha && !hallazgo.fichaVista) {
        marca = 'Lista';
    } else if (hallazgo.reconocer === 'pendiente') {
        marca = 'En fila';
    } else if (ESTADO_MISTERIO[estado]) {
        marca = ESTADO_MISTERIO[estado];
    }
    if (marca) {
        const sello = document.createElement('span');
        sello.className = 'tarjeta__marca';
        sello.textContent = marca;
        if (ESTADO_MISTERIO[estado] === marca) {
            sello.dataset.estado = estado;
        }
        enlace.append(sello);
    }

    item.append(enlace);
    return item;
}

const masNuevo = (a, b) => (b.creado || 0) - (a.creado || 0);


/* ===== INICIO ===== */

// rutaActiva: la salida que va "caminando" (o null), la decide cuaderno.js
export async function pintarLibro(rutaActiva) {
    const hallazgos = await guardado.todos('hallazgos');
    hallazgos.sort(masNuevo);

    botonAlbum.hidden = hallazgos.length === 0;
    pintarIdeaDeHoy(hallazgos);
    textoCuentaLibro.textContent = hallazgos.length
        ? plural(hallazgos.length, 'registro', 'registros')
        : '';  // vacío: la frase de arriba ya explica qué hacer

    // Cada tarjeta: cuántos hay y, de fondo, la foto del último
    await Promise.all([...categorias].map(async (tarjeta) => {
        const delTipo = hallazgos.filter((cada) => cada.tipo === tarjeta.dataset.tipo);
        tarjeta.querySelector('[data-categoria-cuenta]').textContent = delTipo.length;

        const fondo = tarjeta.querySelector('[data-categoria-foto]');
        const conFoto = delTipo.find((cada) => cada.fotos.length);
        const miniatura = conFoto ? await miniaturaDe(conFoto) : null;
        fondo.style.backgroundImage = miniatura ? `url("${direccionDe(miniatura)}")` : '';
        tarjeta.classList.toggle('categoria--con-foto', Boolean(miniatura));
    }));

    rutaActivaEnlace.hidden = !rutaActiva;
    if (rutaActiva) {
        rutaActivaEnlace.href = `#/salida/${rutaActiva.id}`;
        // "Salida 3 · 42 min": para acordarse de que el reloj sigue andando
        const minutos = minutosDe(rutaActiva);
        rutaActivaNombre.textContent = minutos >= 1
            ? `${rutaActiva.nombre} · ${textoMinutos(minutos)}`
            : rutaActiva.nombre;
    }

    const ultimos = hallazgos.slice(0, 6);
    bloqueUltimos.hidden = ultimos.length === 0;
    listaUltimos.replaceChildren(...await Promise.all(ultimos.map(tarjetaDe)));
}


/* ===== SECCIÓN DE UN TIPO ===== */

export async function abrirTipo(tipo) {
    tipoAbierto = TIPOS[tipo] ? tipo : 'planta';
    const datos = TIPOS[tipoAbierto];

    pantallaTipo.dataset.tipo = tipoAbierto;
    tituloTipo.textContent = datos.plural;
    textoAyudaTipo.textContent = datos.ayuda;
    textoBotonRegistrar.textContent = datos.boton;
    coleccionVaciaTexto.textContent = datos.vacio;

    const todos = await guardado.todos('hallazgos');
    pintarIdeas(tipoAbierto, todos);
    const delTipo = todos.filter((cada) => cada.tipo === tipoAbierto);
    delTipo.sort(masNuevo);

    textoCuentaTipo.textContent = delTipo.length
        ? `${delTipo.length} en el libro`
        : 'Por estrenar';
    coleccionVacia.hidden = delTipo.length > 0;
    coleccion.replaceChildren(...await Promise.all(delTipo.map(tarjetaDe)));

    return datos;
}

export function tipoActual() {
    return tipoAbierto;
}
