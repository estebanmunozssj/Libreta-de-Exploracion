/* ===== MEDALLERO =====
   Lo que se ve de los logros: el rango, #/logros y la medalla nueva. */

import { calcularLogros, medallasNuevas, nombreNivel } from './logros.js';
import { plural } from './especies.js';
import { crear, abrirDialogo } from './avisos.js';
import { compartir } from './compartir.js';


/* ===== EL RANGO ===== */

const entradaNombre = document.querySelector('[data-rango-nombre]');
const entradaRelleno = document.querySelector('[data-rango-relleno]');
const entradaFalta = document.querySelector('[data-rango-falta]');
const entradaEstrellas = document.querySelector('[data-rango-estrellas]');

function avanceDe({ estrellas, rango, siguienteRango }) {
    if (!siguienteRango) {
        return { porcentaje: 100, texto: 'Llegó al rango más alto' };
    }
    const tramo = siguienteRango.desde - rango.desde;
    const faltan = siguienteRango.desde - estrellas;
    return {
        porcentaje: Math.round(((estrellas - rango.desde) / tramo) * 100),
        texto: `${plural(faltan, 'estrella', 'estrellas')} para ${siguienteRango.nombre}`
    };
}

export function pintarRango(resultado) {
    const avance = avanceDe(resultado);
    entradaNombre.textContent = resultado.rango.nombre;
    entradaRelleno.style.width = `${avance.porcentaje}%`;
    entradaFalta.textContent = avance.texto;
    entradaEstrellas.textContent = `${resultado.estrellas} ★`;
}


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

    textoEstrellas.textContent = `${resultado.estrellas} estrellas`;
    textoRango.textContent = resultado.rango.nombre;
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

    rotulo.textContent = nuevas.length > 1 ? `${nuevas.length} medallas nuevas` : 'Medalla nueva';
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

    textoRangoNuevo.hidden = !rangoNuevo;
    if (rangoNuevo) {
        textoRangoNuevo.textContent = `Subió de rango: ahora es ${rangoNuevo.nombre}`;
    }

    navigator.vibrate?.([40, 60, 40]);
    await abrirDialogo(dialogo);
}
