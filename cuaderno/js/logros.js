/* ===== LOGROS =====
   Las medallas salen de lo que ya hay en el cuaderno, así cuentan
   también los registros viejos. Tres niveles (bronce, plata, oro),
   una estrella cada uno; los secretos dan dos. */

import * as guardado from './guardado.js';
import {
    especieDe, especiesDelTipo, acerto, semanaDe, semanaDeTiempo, horaEnMinutos, etapaDeSalida, partesDe, diasCompletos, plural
} from './especies.js';
import { misionesCumplidas } from './misiones.js';
import { VALOR, nivelDe, puntosDeRegistros } from './puntos.js';


const LOGROS = [
    { id: 'herbolario', icono: '🌿', nombre: 'Herbolario', que: 'Especies de plantas', metas: [5, 20, 50], unidad: ['especie de planta', 'especies de plantas'], tipo: 'planta' },
    { id: 'avistador', icono: '🦜', nombre: 'Avistador', que: 'Especies de animales', metas: [3, 10, 30], unidad: ['especie de animal', 'especies de animales'], tipo: 'animal' },
    { id: 'cartografo', icono: '🏞️', nombre: 'Cartógrafo', que: 'Lugares registrados', metas: [3, 10, 25], unidad: ['lugar', 'lugares'], tipo: 'lugar' },
    { id: 'coleccionista', icono: '🪶', nombre: 'Coleccionista', que: 'Misterios registrados', metas: [3, 10, 25], unidad: ['misterio', 'misterios'], tipo: 'curiosa' },
    { id: 'caminante', icono: '🥾', nombre: 'Caminante', que: 'Rutas terminadas', metas: [1, 5, 20], unidad: ['ruta', 'rutas'] },
    { id: 'ojo', icono: '👁️', nombre: 'Ojo de naturalista', que: 'Adivinó antes de reconocer', metas: [1, 10, 30], unidad: ['adivinanza acertada', 'adivinanzas acertadas'] },
    { id: 'botanico', icono: '🍃', nombre: 'Botánico de campo', que: 'Plantas con 3 partes o más', metas: [1, 5, 20], unidad: ['planta con 3 partes', 'plantas con 3 partes'] },
    { id: 'memoria', icono: '🧠', nombre: 'Memoria de monte', que: 'Especies que ya conoce en el repaso', metas: [3, 15, 40], unidad: ['especie aprendida', 'especies aprendidas'] },
    { id: 'madrugador', icono: '🌅', nombre: 'Madrugador', que: 'Registros antes de las 7 a. m.', metas: [1, 5, 15], unidad: ['registro temprano', 'registros tempranos'] },
    { id: 'nocturno', icono: '🦉', nombre: 'Búho', que: 'Registros después de las 6:30 p. m.', metas: [1, 5, 15], unidad: ['registro de noche', 'registros de noche'] },
    { id: 'todoterreno', icono: '🧭', nombre: 'Todo terreno', que: 'Días con planta, animal, lugar y misterio', metas: [1, 3, 10], unidad: ['día completo', 'días completos'] },
    { id: 'constante', icono: '🔥', nombre: 'Constante', que: 'Semanas seguidas registrando', metas: [2, 4, 12], unidad: ['semana seguida', 'semanas seguidas'] },
    { id: 'misionero', icono: '🎯', nombre: 'Misionero', que: 'Misiones cumplidas', metas: [3, 12, 40], unidad: ['misión', 'misiones'] },
    { id: 'semanaCompleta', icono: '🏆', nombre: 'Semana redonda', que: 'Semanas con las 3 misiones', metas: [1, 4, 12], unidad: ['semana redonda', 'semanas redondas'] },

    // Secretos: no se dice cómo se ganan hasta ganarlos
    { id: 'cinco', icono: '🌳', nombre: 'Cinco de cinco', que: 'Una planta con hoja, flor, fruto, tallo y entera', pista: 'Una planta, completa', metas: [1], secreto: true },
    { id: 'viejo', icono: '🔁', nombre: 'Viejo conocido', que: 'La misma especie en tres meses distintos', pista: 'Vuelva a encontrarse con alguien', metas: [1], secreto: true }
];

const NIVELES = ['bronce', 'plata', 'oro'];


const LLAVE_VISTOS = 'cuaderno-logros';


/* ===== CONTAR ===== */

function mesDe(hallazgo) {
    const fecha = new Date(hallazgo.creado || 0);
    return `${fecha.getFullYear()}-${fecha.getMonth()}`;
}

function mayorRacha(numeros) {
    const ordenados = [...new Set(numeros)].sort((a, b) => a - b);
    let mejor = 0;
    let seguidas = 0;
    ordenados.forEach((numero, posicion) => {
        seguidas = posicion > 0 && numero === ordenados[posicion - 1] + 1 ? seguidas + 1 : 1;
        mejor = Math.max(mejor, seguidas);
    });
    return mejor;
}

async function contar() {
    const [hallazgos, salidas] = await Promise.all([guardado.todos('hallazgos'), guardado.todos('salidas')]);
    const plantas = hallazgos.filter((cada) => cada.tipo === 'planta' && cada.fotos.length > 1);
    const partes = (await Promise.all(plantas.map(partesDe))).map((cada) => cada.size);

    // La racha de cada especie es la de su registro más repasado
    const rachas = new Map();
    hallazgos.forEach((cada) => {
        const especie = especieDe(cada);
        if (especie) {
            rachas.set(especie, Math.max(rachas.get(especie) || 0, cada.repaso?.racha || 0));
        }
    });

    const mesesPorEspecie = new Map();
    hallazgos.forEach((cada) => {
        const especie = especieDe(cada);
        if (especie) {
            mesesPorEspecie.set(especie, (mesesPorEspecie.get(especie) || new Set()).add(mesDe(cada)));
        }
    });

    const misiones = await misionesCumplidas(hallazgos, salidas);
    const porRegistro = await puntosDeRegistros(hallazgos);
    const semana = semanaDeTiempo(Date.now());

    // Retos de ruta cumplidos: solo cuentan si la ruta trajo algo
    const conRegistros = new Set(hallazgos.map((cada) => cada.salidaId).filter(Boolean));
    const retos = salidas.filter((cada) => cada.retoCumplido && conRegistros.has(cada.id));

    const minutos = hallazgos.map((cada) => horaEnMinutos(cada.hora)).filter((cada) => cada !== null);

    return {
        herbolario: especiesDelTipo(hallazgos, 'planta'),
        avistador: especiesDelTipo(hallazgos, 'animal'),
        cartografo: hallazgos.filter((cada) => cada.tipo === 'lugar').length,
        coleccionista: hallazgos.filter((cada) => cada.tipo === 'curiosa').length,
        caminante: salidas.filter((cada) => etapaDeSalida(cada) === 'terminada').length,
        ojo: hallazgos.filter(acerto).length,
        botanico: partes.filter((cada) => cada >= 3).length,
        memoria: [...rachas.values()].filter((cada) => cada >= 2).length,
        madrugador: minutos.filter((cada) => cada < 7 * 60).length,
        nocturno: minutos.filter((cada) => cada >= 18 * 60 + 30).length,
        todoterreno: diasCompletos(hallazgos),
        constante: mayorRacha(hallazgos.map(semanaDe)),
        misionero: misiones.total,
        semanaCompleta: misiones.semanasCompletas,
        cinco: partes.some((cada) => cada >= 5) ? 1 : 0,
        viejo: [...mesesPorEspecie.values()].some((cada) => cada.size >= 3) ? 1 : 0,

        // Para los puntos (js/puntos.js); no son medallas
        _puntosRegistros: porRegistro.reduce((suma, cada) => suma + cada.puntos, 0),
        _puntosSemana: porRegistro.filter((cada) => cada.semana === semana).reduce((suma, cada) => suma + cada.puntos, 0)
            + misiones.estaSemana * VALOR.mision
            + retos.filter((cada) => semanaDeTiempo(cada.termino || cada.empezo || cada.creada || 0) === semana).length * VALOR.reto,
        _retos: retos.length,
        _misiones: misiones.total,
        _registrosSemana: porRegistro.filter((cada) => cada.semana === semana).length
    };
}

// Se recalcula solo cuando algo cambió en el cuaderno
export const calcularLogros = guardado.hastaQueCambie(calcularDeNuevo);

async function calcularDeNuevo() {
    const cuentas = await contar();

    const logros = LOGROS.map((logro) => {
        const valor = cuentas[logro.id] || 0;
        const nivel = logro.metas.filter((meta) => valor >= meta).length;
        const siguiente = logro.metas[nivel] || null;
        return {
            ...logro,
            valor,
            nivel,
            siguiente,
            estrellas: logro.secreto ? nivel * 2 : nivel
        };
    });

    const estrellas = logros.reduce((suma, cada) => suma + cada.estrellas, 0);

    // Puntos de exploración: registros + misiones + estrellas de medallas
    const puntos = cuentas._puntosRegistros + cuentas._misiones * VALOR.mision
        + cuentas._retos * VALOR.reto + estrellas * VALOR.medalla;
    const nivel = nivelDe(puntos);

    return {
        logros,
        estrellas,
        puntos,
        nivel,
        // "rango" lo siguen usando las láminas y el aviso de subir
        rango: { nombre: nivel.nombre, numero: nivel.numero },
        semana: { puntos: cuentas._puntosSemana, registros: cuentas._registrosSemana }
    };
}

export function nombreNivel(logro, nivel = logro.nivel) {
    if (logro.secreto) {
        return 'secreto';
    }
    return NIVELES[nivel - 1] || '';
}


// Lo ganado desde la última vez. La primera vez solo se anota,
// para no soltar diez medallas juntas de registros viejos.
export async function medallasNuevas(resultado) {
    resultado = resultado || await calcularLogros();
    const ganadas = resultado.logros.flatMap((logro) =>
        Array.from({ length: logro.nivel }, (_, i) => `${logro.id}:${i + 1}`));

    const guardadas = localStorage.getItem(LLAVE_VISTOS);
    localStorage.setItem(LLAVE_VISTOS, JSON.stringify({ ganadas, nivel: resultado.nivel.numero }));
    if (guardadas === null) {
        return { nuevas: [], rangoNuevo: null, resultado };
    }

    const antes = JSON.parse(guardadas);
    const vistas = new Set(antes.ganadas || []);
    // Si subió dos niveles de una, solo se muestra el más alto
    const nuevas = resultado.logros
        .filter((logro) => logro.nivel > 0 && !vistas.has(`${logro.id}:${logro.nivel}`))
        .map((logro) => ({ logro, nivel: logro.nivel }));

    // Antes se guardaba el rango por nombre: ese celular estrena niveles sin aviso
    const rangoNuevo = typeof antes.nivel === 'number' && resultado.nivel.numero > antes.nivel
        ? resultado.nivel
        : null;

    return { nuevas, rangoNuevo, resultado };
}


// Lo que sale en el inicio: "le falta 1 planta para…"
export function logroMasCerca(resultado) {
    const candidatos = resultado.logros.filter((cada) => !cada.secreto && cada.siguiente);
    if (!candidatos.length) {
        return null;
    }
    const masCerca = candidatos.reduce((mejor, cada) => {
        const avance = cada.valor / cada.siguiente;
        return !mejor || avance > mejor.avance ? { logro: cada, avance } : mejor;
    }, null).logro;

    const faltan = masCerca.siguiente - masCerca.valor;
    return {
        logro: masCerca,
        faltan,
        nivel: nombreNivel(masCerca, masCerca.nivel + 1),
        texto: `Le ${faltan === 1 ? 'falta' : 'faltan'} ${plural(faltan, ...masCerca.unidad)}`
    };
}
