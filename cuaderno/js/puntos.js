/* ===== PUNTOS Y NIVELES =====
   Cada registro suma puntos de exploración (PE). Suma más si es algo
   nuevo, si adivinó, si lo completó. Así sube el que más registra,
   pero tomarle 50 fotos a la misma mata no sirve: la misma especie
   más de 2 veces el mismo día ya no suma.

   Los niveles van del 1 en adelante; cada uno pide un poco más que el
   anterior. El título cambia cada pocos niveles. */

import { acerto, especieDe, partesDe, semanaDeTiempo } from './especies.js';


/* ===== CUÁNTO VALE CADA COSA =====
   Si se cambia, cambian los niveles de todos: mejor no tocar mucho.
   El servidor (servidor/publicar.js, liga) no deja pasar más de 110 PE
   por registro (90 + reto de ruta) ni 90 de misiones: si sube algo,
   subir allá también. */

export const VALOR = {
    registro: 10,        // un registro con foto
    especieNueva: 25,    // primera vez de esa especie en su libro
    adivino: 15,         // le atinó antes de reconocer
    completo: 5,         // marcó al menos 2 cosas del menú
    idea: 10,            // la primera vez que cumple esa idea
    partes: 10,          // planta con 3 partes o más
    resuelto: 15,        // misterio resuelto
    mision: 30,          // cada misión de la semana cumplida
    reto: 20,            // reto de ruta cumplido (ruta con 1 registro o más)
    medalla: 20          // cada estrella de medalla (bronce, plata, oro)
};

const REPETIDOS_POR_DIA = 2;

const TITULOS = [
    { desde: 1, nombre: 'Caminante' },
    { desde: 3, nombre: 'Explorador' },
    { desde: 5, nombre: 'Rastreador' },
    { desde: 8, nombre: 'Naturalista' },
    { desde: 11, nombre: 'Guardabosques' },
    { desde: 15, nombre: 'Leyenda del monte' }
];

// PE que pide llegar a un nivel: 0, 50, 150, 300, 500… (cada salto 50 más)
export function puntosParaNivel(nivel) {
    return 25 * (nivel - 1) * nivel;
}

export function nivelDe(puntos) {
    let nivel = 1;
    while (puntosParaNivel(nivel + 1) <= puntos) {
        nivel += 1;
    }
    const titulo = TITULOS.filter((cada) => nivel >= cada.desde).pop().nombre;
    const desde = puntosParaNivel(nivel);
    const hasta = puntosParaNivel(nivel + 1);
    return {
        numero: nivel,
        titulo,
        nombre: `Nivel ${nivel} · ${titulo}`,
        desde,
        hasta,
        faltan: hasta - puntos,
        porcentaje: Math.round(((puntos - desde) / (hasta - desde)) * 100)
    };
}


/* ===== PUNTOS DE CADA REGISTRO ===== */

function dia(tiempo) {
    const fecha = new Date(tiempo || 0);
    return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}

function marcadosDelMenu(hallazgo) {
    return Object.values(hallazgo.detalles || {})
        .filter((valor) => (Array.isArray(valor) ? valor.length : Boolean(valor))).length;
}

// Devuelve [{ hallazgo, puntos, semana }] en orden de creación
export async function puntosDeRegistros(hallazgos) {
    const ordenados = [...hallazgos]
        .filter((cada) => cada.fotos?.length)
        .sort((a, b) => (a.creado || 0) - (b.creado || 0));

    const especiesVistas = new Set();
    const ideasCumplidas = new Set();
    const repetidos = new Map();    // "día|especie" → cuántas

    const partes = await Promise.all(ordenados.map((cada) => (cada.tipo === 'planta' ? partesDe(cada) : null)));

    return ordenados.map((hallazgo, posicion) => {
        const especie = especieDe(hallazgo);
        let puntos = 0;

        // La misma especie, mismo día, más de 2 veces: no suma
        const llaveDia = `${dia(hallazgo.creado)}|${especie}`;
        const veces = especie ? (repetidos.get(llaveDia) || 0) + 1 : 1;
        if (especie) {
            repetidos.set(llaveDia, veces);
        }

        if (veces <= REPETIDOS_POR_DIA) {
            puntos += VALOR.registro;
            if (especie && !especiesVistas.has(especie)) {
                puntos += VALOR.especieNueva;
            }
            if (acerto(hallazgo)) {
                puntos += VALOR.adivino;
            }
            if (marcadosDelMenu(hallazgo) >= 2) {
                puntos += VALOR.completo;
            }
            if (hallazgo.idea && !ideasCumplidas.has(hallazgo.idea)) {
                puntos += VALOR.idea;
            }
            if (partes[posicion] && partes[posicion].size >= 3) {
                puntos += VALOR.partes;
            }
            if (hallazgo.tipo === 'curiosa' && hallazgo.detalles?.estado === 'resuelto') {
                puntos += VALOR.resuelto;
            }
        }

        if (especie) {
            especiesVistas.add(especie);
        }
        if (hallazgo.idea) {
            ideasCumplidas.add(hallazgo.idea);
        }
        return { hallazgo, puntos, semana: semanaDeTiempo(hallazgo.creado || 0) };
    });
}

// Lo que se ganó con un registro, para mostrarlo al tocar "Listo"
export async function puntosDe(hallazgos, id) {
    const lista = await puntosDeRegistros(hallazgos);
    return lista.find((cada) => cada.hallazgo.id === id)?.puntos || 0;
}
