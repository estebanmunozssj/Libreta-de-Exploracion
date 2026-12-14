/* ===== MEDALLERO =====
   Lo que se ve de los logros: el nivel, #/logros y la medalla nueva. */

import { calcularLogros, medallasNuevas, nombreNivel } from './logros.js';
import { VALOR } from './puntos.js';
import { paraLetraJuego } from './especies.js';
import { crear, abrirDialogo } from './avisos.js';
import { compartir } from './compartir.js';


/* ===== EL RANGO ===== */

const entradaNombre = document.querySelector('[data-rango-nombre]');
const entradaRelleno = document.querySelector('[data-rango-relleno]');
const entradaFalta = document.querySelector('[data-rango-falta]');
const entradaEstrellas = document.querySelector('[data-rango-estrellas]');

function avanceDe({ nivel }) {
    return {
        porcentaje: nivel.porcentaje,
        texto: `${nivel.faltan} PE para el nivel ${nivel.numero + 1}`
    };
}

export function pintarRango(resultado) {
    const avance = avanceDe(resultado);
    entradaNombre.textContent = resultado.nivel.nombre;
    entradaRelleno.style.width = `${avance.porcentaje}%`;
    entradaFalta.textContent = avance.texto;
    entradaEstrellas.textContent = `${resultado.puntos} PE`;
}


/* ===== CÓMO SE GANAN PUNTOS =====
   Sale en logros y en la liga; los números vienen de js/puntos.js. */

const COMO = [
    ['📸', 'Cada registro con foto', VALOR.registro],
    ['✨', 'Especie nueva para su libro', VALOR.especieNueva],
    ['👁️', 'Adivinar antes de reconocer, y atinarle', VALOR.adivino],
    ['🏷️', 'Marcar 2 cosas o más del menú', VALOR.completo],
    ['💡', 'Cumplir una idea de la sección', VALOR.idea],
    ['🍃', 'Planta con 3 partes o más', VALOR.partes],
    ['🔍', 'Resolver un misterio', VALOR.resuelto],
    ['🎯', 'Cada misión de la semana', VALOR.mision],
    ['🥾', 'Cumplir el reto de una ruta', VALOR.reto],
    ['★', 'Cada estrella de medalla', VALOR.medalla]
];

document.querySelectorAll('[data-como-puntos]').forEach((lista) => {
    lista.replaceChildren(...COMO.map(([icono, texto, valor]) => {
        const item = crear('li', 'como-puntos__item');
        item.append(crear('span', 'como-puntos__icono', icono), crear('span', 'como-puntos__texto', texto), crear('strong', 'como-puntos__valor', `+${valor}`));
        return item;
    }));
    const nota = crear('li', 'como-puntos__nota', 'La misma especie más de 2 veces el mismo día no suma. En la liga cuentan solo los puntos de la semana (sin medallas).');
    lista.append(nota);
});


/* ===== PANTALLA DE LOGROS ===== */

const textoEstrellas = document.querySelector('[data-logros-estrellas]');
const textoRango = document.querySelector('[data-logros-rango]');
const rellenoRango = document.querySelector('[data-logros-relleno]');
const textoFalta = document.querySelector('[data-logros-falta]');
const listaMedallas = document.querySelector('[data-medallas]');

function medallaDe(logro) {
    const escondido = logro.secreto && logro.nivel === 0;
    const item = crear('li', 'medalla');
    item.dataset.nivel = logro.nivel ? nombreNivel(logro) : 'ninguno';

    item.append(crear('span', 'medalla__icono', escondido ? '?' : logro.icono));
    item.append(crear('span', 'medalla__nombre', escondido ? 'Secreto' : logro.nombre));
    item.append(crear('span', 'medalla__que', escondido ? logro.pista : logro.que));

    if (!logro.secreto) {
        // Tres estrellas: las ganadas se pintan
        const estrellas = crear('span', 'medalla__estrellas');
        estrellas.setAttribute('aria-label', `Nivel ${logro.nivel} de 3`);
        logro.metas.forEach((_, posicion) => {
            const estrella = crear('span', 'medalla__estrella', '★');
            estrella.classList.toggle('medalla__estrella--ganada', posicion < logro.nivel);
            estrellas.append(estrella);
        });
        item.append(estrellas);

        const barra = crear('span', 'medalla__barra');
        const relleno = crear('span', 'medalla__relleno');
        const meta = logro.siguiente || logro.metas.at(-1);
        relleno.style.width = `${Math.min(100, Math.round((logro.valor / meta) * 100))}%`;
        barra.append(relleno);
        item.append(barra);
        item.append(crear('span', 'medalla__cuenta', logro.siguiente ? `${logro.valor} / ${logro.siguiente}` : `${logro.valor} · completo`));
    }

    return item;
}

export async function abrirLogros() {
    const resultado = await calcularLogros();
    const avance = avanceDe(resultado);

    textoEstrellas.textContent = `${resultado.puntos} PE · ${resultado.estrellas} estrellas`;
    textoRango.textContent = resultado.nivel.nombre;
    rellenoRango.style.width = `${avance.porcentaje}%`;
    textoFalta.textContent = avance.texto;

    // Primero las que ya tienen algo, después las que faltan
    const ordenados = [...resultado.logros].sort((a, b) => (b.nivel > 0) - (a.nivel > 0));
    listaMedallas.replaceChildren(...ordenados.map(medallaDe));

    // Viéndolas todas, ya no hay nuevas por avisar
    await medallasNuevas(resultado);
    pintarRango(resultado);
}


/* ===== MEDALLA NUEVA ===== */

const dialogo = document.querySelector('[data-medalla-nueva]');
const rotulo = document.querySelector('[data-medalla-rotulo]');
const lista = document.querySelector('[data-medalla-lista]');
const textoRangoNuevo = document.querySelector('[data-medalla-rango]');

dialogo.querySelector('[data-medalla-ver]').addEventListener('click', () => dialogo.close());

// Se comparte la más alta de las que acaba de ganar
const botonCompartir = dialogo.querySelector('[data-medalla-compartir]');
let paraCompartir = null;
botonCompartir.addEventListener('click', () => {
    if (paraCompartir) {
        compartir('medalla', paraCompartir.logro, paraCompartir.nivel);
    }
});

export async function revisarMedallas(calculado) {
    const { nuevas, rangoNuevo, resultado } = await medallasNuevas(calculado);
    pintarRango(resultado);

    if (!nuevas.length && !rangoNuevo) {
        return;
    }
    if (dialogo.open) {
        dialogo.close();
    }

    // La letra de píxeles no trae mayúsculas con tilde
    rotulo.textContent = paraLetraJuego(nuevas.length > 1
        ? `${nuevas.length} medallas nuevas`
        : nuevas.length ? 'Medalla nueva' : '¡Subió de nivel!');
    paraCompartir = [...nuevas].sort((a, b) => b.nivel - a.nivel)[0] || null;
    botonCompartir.hidden = !paraCompartir;
    lista.replaceChildren(...nuevas.map(({ logro, nivel }) => {
        const item = crear('li', 'medalla-nueva__item');
        item.dataset.nivel = nombreNivel(logro, nivel);
        item.append(crear('span', 'medalla-nueva__icono', logro.icono));
        const texto = crear('span', 'medalla-nueva__texto');
        texto.append(crear('strong', 'medalla-nueva__nombre', logro.nombre));
        texto.append(crear('span', 'medalla-nueva__nivel', logro.secreto ? `Secreta · ${logro.que}` : `${nombreNivel(logro, nivel)} · ${logro.que}: ${logro.metas[nivel - 1]}`));
        item.append(texto);
        return item;
    }));

    // Solo subió de nivel: el número grande hace de medalla
    if (!nuevas.length && rangoNuevo) {
        const item = crear('li', 'medalla-nueva__item nivel-nuevo');
        item.append(crear('span', 'medalla-nueva__icono nivel-nuevo__numero', String(rangoNuevo.numero)));
        const texto = crear('span', 'medalla-nueva__texto');
        texto.append(crear('strong', 'medalla-nueva__nombre', rangoNuevo.titulo));
        texto.append(crear('span', 'medalla-nueva__nivel', `Para el nivel ${rangoNuevo.numero + 1}: ${rangoNuevo.faltan} PE más`));
        item.append(texto);
        lista.replaceChildren(item);
    }

    textoRangoNuevo.hidden = !rangoNuevo || !nuevas.length;
    if (rangoNuevo) {
        textoRangoNuevo.textContent = `¡Nivel ${rangoNuevo.numero}! Ahora es ${rangoNuevo.titulo}`;
    }

    navigator.vibrate?.([40, 60, 40]);
    await abrirDialogo(dialogo);
}
