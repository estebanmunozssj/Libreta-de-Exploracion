/* ===== RETOS DE RUTA =====
   Cada ruta sale con un reto: algo concreto que buscar mientras camina
   ("dos animales", "camine 2 km"…). Se escoge antes de salir (se puede
   cambiar) y se va llenando solo. Cumplido suma VALOR.reto en js/puntos.js. */

import { acerto } from './especies.js';

/* contar(datos) recibe:
   { registros, nuevas, metros, minutos, primerMinuto } */
export const RETOS = [
    {
        id: 'tres-secciones',
        icono: '🌈',
        texto: 'Una planta, un animal y un lugar',
        meta: 3,
        unidad: 'secciones',
        contar: (datos) => ['planta', 'animal', 'lugar'].filter((tipo) => datos.registros.some((cada) => cada.tipo === tipo)).length
    },
    {
        id: 'dos-animales',
        icono: '🦋',
        texto: 'Encuentre dos animales',
        meta: 2,
        unidad: 'animales',
        contar: (datos) => datos.registros.filter((cada) => cada.tipo === 'animal').length
    },
    {
        id: 'cuatro-plantas',
        icono: '🌿',
        texto: 'Cuatro plantas en el camino',
        meta: 4,
        unidad: 'plantas',
        contar: (datos) => datos.registros.filter((cada) => cada.tipo === 'planta').length
    },
    {
        id: 'dos-km',
        icono: '🥾',
        texto: 'Camine 2 kilómetros',
        meta: 2000,
        unidad: 'metros',
        contar: (datos) => Math.round(datos.metros)
    },
    {
        id: 'cinco-registros',
        icono: '📸',
        texto: 'Cinco registros en una ruta',
        meta: 5,
        unidad: 'registros',
        contar: (datos) => datos.registros.length
    },
    {
        id: 'rapido',
        icono: '⏱️',
        texto: 'El primer registro antes de 10 minutos',
        meta: 1,
        unidad: '',
        contar: (datos) => (datos.primerMinuto !== null && datos.primerMinuto <= 10 ? 1 : 0)
    },
    {
        id: 'misterio',
        icono: '🔍',
        texto: 'Encuentre un misterio (pluma, huella, hueso…)',
        meta: 1,
        unidad: '',
        contar: (datos) => datos.registros.filter((cada) => cada.tipo === 'curiosa').length
    },
    {
        id: 'dos-lugares',
        icono: '🏞️',
        texto: 'Dos rincones que valgan la foto',
        meta: 2,
        unidad: 'lugares',
        contar: (datos) => datos.registros.filter((cada) => cada.tipo === 'lugar').length
    },
    {
        id: 'adivino',
        icono: '🎯',
        texto: 'Adivine bien qué es una',
        meta: 1,
        unidad: '',
        contar: (datos) => datos.registros.filter(acerto).length
    },
    {
        id: 'larga',
        icono: '🕰️',
        texto: 'Una ruta de 45 minutos o más',
        meta: 45,
        unidad: 'minutos',
        contar: (datos) => Math.floor(datos.minutos)
    },
    {
        id: 'nueva',
        icono: '✨',
        texto: 'Algo que nunca había registrado',
        meta: 1,
        unidad: '',
        contar: (datos) => datos.nuevas.length
    }
];

export function retoPorId(id) {
    return RETOS.find((cada) => cada.id === id) || null;
}

// Uno al azar, distinto del que ya estaba (para el botón "Otro reto")
export function retoAlAzar(excepto = '') {
    const opciones = RETOS.filter((cada) => cada.id !== excepto);
    return opciones[Math.floor(Math.random() * opciones.length)];
}

// { valor, meta, porcentaje, cumplido, texto: "1 de 2 animales" }
export function avanceDelReto(reto, datos) {
    const valor = Math.min(reto.meta, reto.contar(datos));
    let texto;
    if (reto.unidad === 'metros') {
        texto = `${(valor / 1000).toFixed(1).replace('.', ',')} de 2 km`;
    } else if (reto.meta === 1) {
        texto = valor ? '¡Listo!' : 'Todavía no';
    } else {
        texto = `${valor} de ${reto.meta} ${reto.unidad}`;
    }
    return {
        valor,
        meta: reto.meta,
        porcentaje: Math.round((valor / reto.meta) * 100),
        cumplido: valor >= reto.meta,
        texto
    };
}
