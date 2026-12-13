/* ===== EL MENÚ DE CADA SECCIÓN =====
   Cada tipo pregunta lo suyo: a una planta, cómo estaba; a un animal,
   qué hacía; a un lugar, cómo se llega; a un misterio, qué tan resuelto va.
   En el monte todo es de un toque (chips). Lo que hay que escribir va
   plegado en "Completar en casa".

   Se guarda en hallazgo.detalles = { clave: valor }. Si cambio el tipo
   no se borra nada: solo se esconde lo que no es de ese tipo.
   Lugares y misterios no llevan nombre científico. */

import * as guardado from './guardado.js';
import { crear } from './avisos.js';
import { portadaDe } from './especies.js';
import { ideaPorId } from './ideas.js';


/* ===== QUÉ PREGUNTA CADA UNO =====
   opciones: [valor, texto]. varias: se pueden marcar varias. */

export const MENUS = {
    planta: {
        titulo: 'Cómo es',
        nombre: '¿Cómo se llama?',
        cientifico: true,
        aprender: true,
        toques: [
            { clave: 'forma', pregunta: '¿Qué forma tiene?', opciones: [
                ['arbol', 'Árbol'], ['arbusto', 'Arbusto'], ['hierba', 'Hierba'],
                ['enredadera', 'Enredadera'], ['encima', 'Crece sobre otra'], ['hongo', 'Hongo']
            ] },
            { clave: 'momento', pregunta: '¿Cómo estaba hoy?', varias: true, opciones: [
                ['flor', 'Con flor'], ['fruto', 'Con fruto'], ['hojas', 'Solo hojas'],
                ['retono', 'Retoñando'], ['seca', 'Seca']
            ] }
        ],
        enCasa: [
            { clave: 'olor', pregunta: '¿A qué huele?', ayuda: 'Estruje una hoja y huela' },
            { clave: 'tacto', pregunta: '¿Cómo se siente al tocarla?', ayuda: 'Áspera, peluda, pegajosa, con espinas…' },
            { clave: 'uso', pregunta: '¿Para qué la usan aquí?', ayuda: 'Remedio, comida, cerca viva… lo que le cuenten' }
        ]
    },

    animal: {
        titulo: 'Qué hacía',
        nombre: '¿Qué animal es?',
        cientifico: true,
        aprender: true,
        toques: [
            { clave: 'grupo', pregunta: '¿Qué es?', opciones: [
                ['ave', 'Ave'], ['insecto', 'Insecto'], ['mariposa', 'Mariposa'], ['reptil', 'Reptil'],
                ['anfibio', 'Rana o sapo'], ['mamifero', 'Mamífero'], ['arana', 'Araña'], ['otro', 'Otro']
            ] },
            { clave: 'haciendo', pregunta: '¿Qué estaba haciendo?', varias: true, opciones: [
                ['comiendo', 'Comiendo'], ['cantando', 'Cantando'], ['volando', 'Volando'], ['cazando', 'Cazando'],
                ['quieto', 'Quieto'], ['escondido', 'Escondido'], ['cria', 'Con cría'], ['nido', 'En el nido']
            ] },
            { clave: 'como', pregunta: '¿Cómo lo encontró?', opciones: [
                ['visto', 'Lo vi'], ['oido', 'Lo oí'], ['huella', 'Una huella'], ['rastro', 'Un rastro']
            ] },
            { clave: 'cuantos', pregunta: '¿Cuántos había?', opciones: [
                ['uno', 'Uno'], ['pocos', '2 a 5'], ['muchos', 'Muchos']
            ] }
        ],
        enCasa: [
            { clave: 'comportamiento', pregunta: '¿Qué pasó?', ayuda: 'Lo que hizo, como si se lo contara a alguien', largo: true },
            { clave: 'sonido', pregunta: '¿Cómo suena?', ayuda: 'Imítelo con letras: "tuí-tuí", "crrr"…' }
        ]
    },

    lugar: {
        titulo: 'Cómo es el sitio',
        nombre: '¿Cómo le dicen a este sitio?',
        cientifico: false,
        aprender: false,
        vecinos: true,
        toques: [
            { clave: 'sitio', pregunta: '¿Qué es?', opciones: [
                ['quebrada', 'Quebrada'], ['cascada', 'Cascada'], ['mirador', 'Mirador'], ['bosque', 'Bosque'],
                ['cueva', 'Cueva'], ['arbol', 'Árbol gigante'], ['camino', 'Camino viejo'], ['potrero', 'Potrero'], ['otro', 'Otro']
            ] },
            { clave: 'llegar', pregunta: '¿Qué tan duro es llegar?', opciones: [
                ['facil', 'Fácil'], ['medio', 'Medio'], ['duro', 'Duro']
            ] },
            { clave: 'hora', pregunta: '¿A qué hora es mejor?', varias: true, opciones: [
                ['amanecer', 'Amanecer'], ['manana', 'Mañana'], ['mediodia', 'Mediodía'],
                ['tarde', 'Tarde'], ['atardecer', 'Atardecer'], ['noche', 'Noche']
            ] },
            { clave: 'agua', pregunta: '¿Hay agua?', opciones: [
                ['banarse', 'Para bañarse'], ['si', 'Sí, poca'], ['no', 'No']
            ] }
        ],
        enCasa: [
            { clave: 'camino', pregunta: '¿Cuánto se camina?', ayuda: 'Ej.: 40 minutos desde el pueblo' },
            { clave: 'historia', pregunta: '¿Qué cuentan de aquí?', ayuda: 'Una historia, una leyenda, lo que dice un vecino', largo: true }
        ]
    },

    curiosa: {
        titulo: 'El misterio',
        nombre: '¿Qué será?',
        cientifico: false,
        aprender: true,
        toques: [
            { clave: 'estado', pregunta: '¿Cómo va?', opciones: [
                ['misterio', 'Misterio'], ['pistas', 'Tengo pistas'], ['resuelto', 'Resuelto']
            ] },
            { clave: 'material', pregunta: '¿De qué es?', opciones: [
                ['piedra', 'Piedra'], ['hueso', 'Hueso'], ['pluma', 'Pluma'], ['cascara', 'Cáscara'],
                ['nido', 'Nido'], ['huella', 'Huella'], ['madera', 'Madera'], ['metal', 'Metal'],
                ['vidrio', 'Vidrio'], ['barro', 'Barro'], ['otro', 'Otro']
            ] },
            { clave: 'origen', pregunta: '¿Natural o hecho por gente?', opciones: [
                ['natural', 'Natural'], ['gente', 'Hecho por gente'], ['nose', 'No sé']
            ] }
        ],
        enCasa: [
            { clave: 'teorias', pregunta: 'Mis teorías', ayuda: 'Lo que usted cree que es', largo: true },
            { clave: 'dijeron', pregunta: 'Lo que me dijeron', ayuda: 'Pregúntele a alguien que sepa', largo: true }
        ],
        // "Es de…": una pluma con su ave, una huella con su animal
        deQuien: true
    }
};

// El estado del misterio, para la marca de la tarjeta
export const ESTADO_MISTERIO = {
    misterio: 'Misterio',
    pistas: 'Pistas',
    resuelto: 'Resuelto'
};

export function menuDe(tipo) {
    return MENUS[tipo] || MENUS.curiosa;
}


/* ===== PIEZAS DE LA PANTALLA ===== */

const bloque = document.querySelector('[data-menu]');
const tituloBloque = bloque.querySelector('[data-menu-titulo]');
const textoIdea = bloque.querySelector('[data-menu-idea]');
const cajaToques = bloque.querySelector('[data-menu-toques]');
const enCasa = document.querySelector('[data-en-casa]');
const cajaEnCasa = enCasa.querySelector('[data-en-casa-campos]');
const bloqueVecinos = document.querySelector('[data-vecinos]');
const listaVecinos = bloqueVecinos.querySelector('[data-vecinos-lista]');
const textoVecinos = bloqueVecinos.querySelector('[data-vecinos-texto]');

let actual = null;
let alCambiar = () => {};


/* ===== TOQUES ===== */

function marcado(pregunta, valor) {
    const guardadoAhora = actual.detalles[pregunta.clave];
    return pregunta.varias ? (guardadoAhora || []).includes(valor) : guardadoAhora === valor;
}

function tocar(pregunta, valor) {
    const detalles = actual.detalles;
    if (pregunta.varias) {
        const lista = new Set(detalles[pregunta.clave] || []);
        lista.has(valor) ? lista.delete(valor) : lista.add(valor);
        detalles[pregunta.clave] = [...lista];
    } else {
        // Tocar el que ya estaba lo quita (por si se equivocó)
        detalles[pregunta.clave] = detalles[pregunta.clave] === valor ? '' : valor;
    }
    pintarToques();
    alCambiar();
}

function pintarToques() {
    const menu = menuDe(actual.tipo);

    cajaToques.replaceChildren(...menu.toques.map((pregunta) => {
        const grupo = crear('div', 'toques');
        grupo.setAttribute('role', 'group');
        const titulo = crear('p', 'toques__pregunta', pregunta.pregunta);
        titulo.id = `toque-${pregunta.clave}`;
        grupo.setAttribute('aria-labelledby', titulo.id);

        const fila = crear('div', 'toques__fila');
        pregunta.opciones.forEach(([valor, texto]) => {
            const chip = crear('button', 'chip', texto);
            chip.type = 'button';
            chip.setAttribute('aria-pressed', String(marcado(pregunta, valor)));
            chip.addEventListener('click', () => tocar(pregunta, valor));
            fila.append(chip);
        });

        grupo.append(titulo, fila);
        return grupo;
    }));
}


/* ===== COMPLETAR EN CASA ===== */

async function opcionesDeQuien() {
    const todos = await guardado.todos('hallazgos');
    return todos
        .filter((cada) => (cada.tipo === 'animal' || cada.tipo === 'planta') && cada.nombre)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

async function pintarEnCasa() {
    const menu = menuDe(actual.tipo);
    const campos = menu.enCasa.map((pregunta) => {
        const campo = crear('label', 'campo');
        campo.append(crear('span', 'campo__nombre', pregunta.pregunta));
        const entrada = crear(pregunta.largo ? 'textarea' : 'input', 'campo__entrada');
        if (pregunta.largo) {
            entrada.rows = 3;
        } else {
            entrada.type = 'text';
            entrada.maxLength = 120;
        }
        entrada.placeholder = pregunta.ayuda;
        entrada.value = actual.detalles[pregunta.clave] || '';
        // data-detalle: cuaderno.js no lo trata como campo del formulario
        entrada.dataset.detalle = pregunta.clave;
        entrada.addEventListener('input', () => {
            actual.detalles[pregunta.clave] = entrada.value;
            alCambiar();
        });
        campo.append(entrada);
        return campo;
    });

    if (menu.deQuien) {
        const campo = crear('label', 'campo');
        campo.append(crear('span', 'campo__nombre', '¿De quién es?'));
        const lista = crear('select', 'campo__entrada');
        lista.dataset.detalle = 'deQuien';
        lista.append(new Option('No sé todavía', ''));
        const este = actual;
        (await opcionesDeQuien()).forEach((cada) => {
            lista.append(new Option(cada.nombre, cada.id));
        });
        if (este !== actual) {
            return;
        }
        lista.value = actual.detalles.deQuien || '';
        lista.addEventListener('change', () => {
            actual.detalles.deQuien = lista.value;
            alCambiar();
        });
        campo.append(lista);
        campos.push(campo);
    }

    cajaEnCasa.replaceChildren(...campos);
}


/* ===== LO QUE VIVE AQUÍ =====
   Un lugar junta solo lo que se registró cerca (por GPS). */

const RADIO_VECINOS = 150;

// Distancia en metros entre dos puntos
function metros(a, b) {
    const radian = Math.PI / 180;
    const dLat = (b.lat - a.lat) * radian;
    const dLon = (b.lon - a.lon) * radian;
    const h = Math.sin(dLat / 2) ** 2
        + Math.cos(a.lat * radian) * Math.cos(b.lat * radian) * Math.sin(dLon / 2) ** 2;
    return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

export async function vecinosDe(lugar) {
    if (!lugar.ubicacion) {
        return [];
    }
    const todos = await guardado.todos('hallazgos');
    return todos
        .filter((cada) => cada.id !== lugar.id && cada.tipo !== 'lugar' && cada.ubicacion)
        .map((cada) => ({ cada, distancia: metros(lugar.ubicacion, cada.ubicacion) }))
        .filter(({ distancia }) => distancia <= RADIO_VECINOS)
        .sort((a, b) => a.distancia - b.distancia)
        .map(({ cada }) => cada);
}

let direcciones = [];

async function pintarVecinos() {
    const menu = menuDe(actual.tipo);
    bloqueVecinos.hidden = !menu.vecinos;
    if (!menu.vecinos) {
        return;
    }
    direcciones.forEach((direccion) => URL.revokeObjectURL(direccion));
    direcciones = [];

    const este = actual;
    const vecinos = await vecinosDe(actual);
    if (este !== actual) {
        return;
    }

    if (!actual.ubicacion) {
        textoVecinos.textContent = 'Cuando el lugar tenga ubicación, aquí aparece lo que registre cerca.';
    } else if (!vecinos.length) {
        textoVecinos.textContent = 'Todavía nada. Lo que registre a menos de 150 m de aquí sale en esta lista.';
    } else {
        textoVecinos.textContent = vecinos.length === 1
            ? '1 registro a menos de 150 m.'
            : `${vecinos.length} registros a menos de 150 m.`;
    }

    listaVecinos.replaceChildren(...await Promise.all(vecinos.map(async (cada) => {
        const item = crear('li');
        const enlace = crear('a', 'vecino');
        enlace.href = `#/hallazgo/${cada.id}`;
        enlace.dataset.tipo = cada.tipo;
        const imagen = crear('span', 'vecino__imagen', '?');
        const portada = await portadaDe(cada);
        if (portada) {
            const foto = document.createElement('img');
            const direccion = URL.createObjectURL(portada.miniatura);
            direcciones.push(direccion);
            foto.src = direccion;
            foto.alt = '';
            imagen.replaceChildren(foto);
        }
        enlace.append(imagen, crear('span', 'vecino__nombre', cada.nombre || '¿Qué será?'));
        item.append(enlace);
        return item;
    })));
}


/* ===== DESDE CUADERNO.JS ===== */

// Llegó o cambió la ubicación del registro abierto
export function refrescarVecinos() {
    if (actual) {
        pintarVecinos();
    }
}

export function iniciarMenus(opciones) {
    alCambiar = opciones.alCambiar;
}

// Se llama al abrir un registro y cuando cambia su tipo o su ubicación
export async function mostrarMenu(hallazgo) {
    actual = hallazgo;
    if (!actual.detalles) {
        actual.detalles = {};
    }
    const menu = menuDe(actual.tipo);
    bloque.dataset.tipo = actual.tipo;
    tituloBloque.textContent = menu.titulo;

    // Si nació de una idea, le recuerdo cómo grabarlo
    const idea = ideaPorId(actual.idea);
    textoIdea.hidden = !idea;
    if (idea) {
        textoIdea.replaceChildren(crear('strong', '', `${idea.icono} ${idea.titulo}. `), `Para el video: ${idea.toma}`);
    }
    pintarToques();
    await Promise.all([pintarEnCasa(), pintarVecinos()]);
}
