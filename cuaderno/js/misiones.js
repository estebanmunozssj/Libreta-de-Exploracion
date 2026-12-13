/* ===== MISIONES DE LA SEMANA =====
   Tres retos cada lunes (fácil, medio, difícil). Salen del número de la
   semana, así que no se guardan: se cuentan con los registros de esa
   semana, y por eso también cuentan las semanas pasadas. */

import * as guardado from './guardado.js';
import {
    especiesDelTipo, acerto, primerasVeces, semanaDe, semanaDeTiempo,
    diasQuedanEnLaSemana, etapaDeSalida, horaEnMinutos, partesDe, diasCompletos
} from './especies.js';


// contar(semana) recibe lo que arma armarSemana
const delTipo = (tipo) => (semana) => semana.hallazgos.filter((cada) => cada.tipo === tipo).length;
const especiesDe = (tipo) => (semana) => especiesDelTipo(semana.hallazgos, tipo);

const RETOS = {
    facil: [
        { id: 'plantas2', icono: '🌿', texto: 'Registre 2 plantas', meta: 2, contar: delTipo('planta') },
        { id: 'animal1', icono: '🦜', texto: 'Registre un animal', meta: 1, contar: delTipo('animal') },
        { id: 'lugar1', icono: '🏞️', texto: 'Registre un lugar que le guste', meta: 1, contar: delTipo('lugar') },
        { id: 'cosa1', icono: '🪶', texto: 'Encuentre un misterio', meta: 1, contar: delTipo('curiosa') },
        { id: 'registros4', icono: '📸', texto: 'Haga 4 registros', meta: 4, contar: (semana) => semana.hallazgos.length }
    ],
    medio: [
        { id: 'flor', icono: '🌸', texto: 'Fotografíe una flor (parte «Flor»)', meta: 1, contar: (semana) => semana.partes.filter((cada) => cada.has('flor')).length },
        { id: 'nuevas2', icono: '✨', texto: '2 especies nuevas para su libro', meta: 2, contar: (semana) => semana.nuevas },
        { id: 'adivinar', icono: '👁️', texto: 'Adivine qué es antes de reconocerlo… y atine', meta: 1, contar: (semana) => semana.hallazgos.filter(acerto).length },
        { id: 'madrugar', icono: '🌅', texto: 'Registre algo antes de las 8 a. m.', meta: 1, contar: (semana) => semana.minutos.filter((cada) => cada < 8 * 60).length },
        { id: 'tarde', icono: '🌇', texto: 'Registre algo después de las 5 p. m.', meta: 1, contar: (semana) => semana.minutos.filter((cada) => cada >= 17 * 60).length },
        { id: 'animales2', icono: '🦋', texto: '2 animales distintos', meta: 2, contar: especiesDe('animal') }
    ],
    dificil: [
        { id: 'ruta', icono: '🥾', texto: 'Termine una ruta', meta: 1, contar: (semana) => semana.terminadas.length },
        { id: 'partes3', icono: '🍃', texto: 'Una planta con 3 partes (hoja, flor, fruto…)', meta: 1, contar: (semana) => semana.partes.filter((cada) => cada.size >= 3).length },
        { id: 'cuatro', icono: '🧭', texto: 'Un día con planta, animal, lugar y misterio', meta: 1, contar: (semana) => semana.diasCompletos },
        { id: 'ruta5', icono: '🗺️', texto: 'Una ruta con 5 registros o más', meta: 1, contar: (semana) => semana.terminadas.filter((cada) => cada.registros >= 5).length },
        { id: 'nuevas4', icono: '🌟', texto: '4 especies nuevas para su libro', meta: 4, contar: (semana) => semana.nuevas }
    ]
};

const LLAVE_VISTAS = 'cuaderno-misiones';


// Un "azar" que da siempre lo mismo para la misma semana
function azarDe(semana, sal) {
    let valor = (semana * 2654435761 + sal * 40503) >>> 0;
    valor ^= valor >>> 15;
    valor = Math.imul(valor, 2246822519) >>> 0;
    valor ^= valor >>> 13;
    return valor >>> 0;
}

function retosDe(semana) {
    return ['facil', 'medio', 'dificil'].map((nivel, posicion) => {
        const lista = RETOS[nivel];
        return { ...lista[azarDe(semana, posicion + 1) % lista.length], nivel };
    });
}


async function armarSemana(deLaSemana, terminadas, nuevas) {
    const plantas = deLaSemana.filter((cada) => cada.tipo === 'planta' && cada.fotos.length > 0);
    return {
        hallazgos: deLaSemana,
        minutos: deLaSemana.map((cada) => horaEnMinutos(cada.hora)).filter((cada) => cada !== null),
        partes: await Promise.all(plantas.map(partesDe)),
        nuevas,
        diasCompletos: diasCompletos(deLaSemana),
        terminadas
    };
}

// Todo repartido por semana de una vez
function porSemana(hallazgos, salidas) {
    const semanas = new Map();
    const deSemana = (numero) => {
        if (!semanas.has(numero)) {
            semanas.set(numero, { hallazgos: [], terminadas: [], nuevas: 0 });
        }
        return semanas.get(numero);
    };
    const registrosPorSalida = new Map();
    hallazgos.forEach((cada) => {
        deSemana(semanaDe(cada)).hallazgos.push(cada);
        registrosPorSalida.set(cada.salidaId, (registrosPorSalida.get(cada.salidaId) || 0) + 1);
    });
    primerasVeces(hallazgos).forEach((cada) => {
        deSemana(semanaDe(cada)).nuevas += 1;
    });
    salidas
        .filter((cada) => etapaDeSalida(cada) === 'terminada')
        .forEach((cada) => {
            deSemana(semanaDe(cada)).terminadas.push({ ...cada, registros: registrosPorSalida.get(cada.id) || 0 });
        });
    return semanas;
}

async function contarSemana(numero, grupo = { hallazgos: [], terminadas: [], nuevas: 0 }) {
    return resolver(numero, await armarSemana(grupo.hallazgos, grupo.terminadas, grupo.nuevas));
}

function resolver(numero, semana) {
    return retosDe(numero).map(({ contar, ...reto }) => {
        const valor = Math.min(reto.meta, contar(semana));
        return { ...reto, valor, cumplida: valor >= reto.meta };
    });
}

// Si esta semana todavía no hay nada, la racha de la pasada sigue viva
function rachaActual(hallazgos, estaSemana) {
    const semanas = new Set(hallazgos.map(semanaDe));
    let desde = semanas.has(estaSemana) ? estaSemana : estaSemana - 1;
    let racha = 0;
    while (semanas.has(desde)) {
        racha += 1;
        desde -= 1;
    }
    return { racha, activaEstaSemana: semanas.has(estaSemana) };
}


export async function misionesDeLaSemana() {
    const [hallazgos, salidas] = await Promise.all([guardado.todos('hallazgos'), guardado.todos('salidas')]);
    const numero = semanaDeTiempo(Date.now());
    const misiones = await contarSemana(numero, porSemana(hallazgos, salidas).get(numero));

    return {
        numero,
        misiones,
        cumplidas: misiones.filter((cada) => cada.cumplida).length,
        diasQuedan: diasQuedanEnLaSemana(),
        ...rachaActual(hallazgos, numero)
    };
}

// Desde el primer registro, para los logros
export async function misionesCumplidas(hallazgos, salidas) {
    const semanas = await Promise.all(
        [...porSemana(hallazgos, salidas)].map(([numero, grupo]) => contarSemana(numero, grupo))
    );
    const numeros = [...porSemana(hallazgos, salidas).keys()];
    const cumplidas = semanas.map((misiones) => misiones.filter((cada) => cada.cumplida).length);
    const actual = numeros.indexOf(semanaDeTiempo(Date.now()));
    return {
        total: cumplidas.reduce((suma, cada) => suma + cada, 0),
        semanasCompletas: cumplidas.filter((cada) => cada === 3).length,
        // Para la liga: solo las de esta semana
        estaSemana: actual === -1 ? 0 : cumplidas[actual]
    };
}

// Las cumplidas desde la última vez que se miró
export function misionesNuevas(datos) {
    const guardadas = JSON.parse(localStorage.getItem(LLAVE_VISTAS) || 'null');
    const cumplidas = datos.misiones.filter((cada) => cada.cumplida).map((cada) => cada.id);
    localStorage.setItem(LLAVE_VISTAS, JSON.stringify({ semana: datos.numero, cumplidas }));

    if (!guardadas) {
        return [];
    }
    const vistas = guardadas.semana === datos.numero ? new Set(guardadas.cumplidas) : new Set();
    return datos.misiones.filter((cada) => cada.cumplida && !vistas.has(cada.id));
}
