/* ===== EL DIBUJO COMO SVG =====
   Arma el archivo SVG igual a los del blog (img/hallazgos/):
   400 × 300, fondo oscuro con curvas de nivel y encima mis trazos.
   Cada trazo lleva class="trazo" y pathLength="1": con eso el blog
   puede "dibujarlo" en el mismo orden en que lo hice. */

import { caminoDe } from './pulir.js';

export const ANCHO = 400;
export const ALTO = 300;

export const FONDO = '#101214';
export const COLOR_CURVAS = '#1B1F22';

// Las curvas de nivel del fondo, las mismas de img/hallazgos/*.svg
export const CURVAS = Array.from({ length: 9 }, (_, i) => {
    const y = 40 + i * 34;
    return `M-10 ${y}C80 ${y - 30} 160 ${y + 20} 240 ${y - 10}S360 ${y - 40} 420 ${y - 5}`;
});

// Los colores salen de los dibujos del blog
export const COLORES = [
    { nombre: 'Lima', valor: '#B4FF00' },
    { nombre: 'Verde', valor: '#7FB800' },
    { nombre: 'Verde oscuro', valor: '#4E7300' },
    { nombre: 'Blanco', valor: '#F2F4EC' },
    { nombre: 'Cereza', valor: '#E0103A' },
    { nombre: 'Rosado', valor: '#FF7FAF' },
    { nombre: 'Oro', valor: '#FFC21A' },
    { nombre: 'Naranja', valor: '#FF8A1F' },
    { nombre: 'Cian', valor: '#00E5FF' },
    { nombre: 'Café', valor: '#8B5A2B' },
    { nombre: 'Gris', valor: '#9BA39A' },
    { nombre: 'Negro', valor: '#08090A' }
];


/* ===== BORDE DE LOS RELLENOS =====
   Un relleno lleva un borde del mismo color pero más oscuro,
   como la iguana del blog (lima con borde verde oscuro). */

export function oscurecer(hex, cuanto = 0.45) {
    const valor = parseInt(hex.slice(1), 16);
    const canal = (corrimiento) => Math.round(((valor >> corrimiento) & 255) * (1 - cuanto));
    const nuevo = (canal(16) << 16) | (canal(8) << 8) | canal(0);
    return `#${nuevo.toString(16).padStart(6, '0').toUpperCase()}`;
}

// Lo que dice el texto (título) no puede romper el SVG
function limpiarTexto(texto) {
    return texto
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}


/* ===== CADA TRAZO =====
   Devuelve cómo pintarlo: lo usan el SVG y el lienzo del editor,
   así lo que veo al dibujar es igual a lo que se guarda. */

export function estiloDe(trazo, pulido) {
    const { d } = caminoDe(trazo, pulido);

    if (trazo.herramienta === 'relleno') {
        return {
            d,
            relleno: trazo.color,
            linea: oscurecer(trazo.color),
            grosor: 1.6
        };
    }

    return {
        d,
        relleno: null,
        linea: trazo.color,
        grosor: trazo.grosor
    };
}


/* ===== EL ARCHIVO ===== */

export function crearSvg(dibujo, titulo) {
    const trazos = dibujo.trazos.map((trazo) => {
        const estilo = estiloDe(trazo, dibujo.pulido);

        if (estilo.relleno) {
            return `<path class="trazo trazo--relleno" d="${estilo.d}" fill="${estilo.relleno}" stroke="${estilo.linea}" stroke-width="${estilo.grosor}" pathLength="1"/>`;
        }
        return `<path class="trazo" d="${estilo.d}" fill="none" stroke="${estilo.linea}" stroke-width="${estilo.grosor}" pathLength="1"/>`;
    });

    const curvas = CURVAS.map((d) => `<path d="${d}"/>`).join('');

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}" width="${ANCHO}" height="${ALTO}">`,
        `  <title>${limpiarTexto(titulo || 'Dibujo de la libreta de campo')}</title>`,
        `  <rect width="${ANCHO}" height="${ALTO}" fill="${FONDO}"/>`,
        `  <g fill="none" stroke="${COLOR_CURVAS}" stroke-width="1.2">${curvas}</g>`,
        '  <g stroke-linecap="round" stroke-linejoin="round">',
        ...trazos.map((trazo) => `    ${trazo}`),
        '  </g>',
        '</svg>'
    ].join('\n');
}
