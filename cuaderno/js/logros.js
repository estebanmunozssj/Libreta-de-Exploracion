/* ===== LOGROS =====
   Medallas que se ganan solas con lo que ya hay en el cuaderno (no se
   guarda nada aparte, así también cuentan los registros viejos).
   Cada logro tiene tres niveles: bronce, plata y oro. Cada nivel da una
   estrella; los secretos dan dos. Las estrellas suben el rango.
   Lo único que se guarda es qué medallas ya se mostraron, para avisar
   de las nuevas con una tarjeta grande. */

import * as guardado from './guardado.js';


/* ===== LA LISTA ===== */

const LOGROS = [
    { id: 'herbolario', icono: '🌿', nombre: 'Herbolario', que: 'Especies de plantas', metas: [5, 20, 50] },
    { id: 'avistador', icono: '🦜', nombre: 'Avistador', que: 'Especies de animales', metas: [3, 10, 30] },
    { id: 'cartografo', icono: '🏞️', nombre: 'Cartógrafo', que: 'Lugares registrados', metas: [3, 10, 25] },
    { id: 'coleccionista', icono: '🪶', nombre: 'Coleccionista', que: 'Cosas curiosas', metas: [3, 10, 25] },
    { id: 'caminante', icono: '🥾', nombre: 'Caminante', que: 'Rutas terminadas', metas: [1, 5, 20] },
    { id: 'ojo', icono: '👁️', nombre: 'Ojo de naturalista', que: 'Adivinó antes de reconocer', metas: [1, 10, 30] },
    { id: 'botanico', icono: '🍃', nombre: 'Botánico de campo', que: 'Plantas con 3 partes o más', metas: [1, 5, 20] },
    { id: 'memoria', icono: '🧠', nombre: 'Memoria de monte', que: 'Especies que ya conoce en el repaso', metas: [3, 15, 40] },
    { id: 'dibujante', icono: '✏️', nombre: 'Dibujante', que: 'Registros con dibujo', metas: [1, 5, 15] },
    { id: 'madrugador', icono: '🌅', nombre: 'Madrugador', que: 'Registros antes de las 7 a. m.', metas: [1, 5, 15] },
    { id: 'nocturno', icono: '🦉', nombre: 'Búho', que: 'Registros después de las 6:30 p. m.', metas: [1, 5, 15] },
    { id: 'todoterreno', icono: '🧭', nombre: 'Todo terreno', que: 'Días con planta, animal, lugar y cosa', metas: [1, 3, 10] },
    { id: 'constante', icono: '🔥', nombre: 'Constante', que: 'Semanas seguidas registrando', metas: [2, 4, 12] },

    // Secretos: no se dice cómo se ganan hasta ganarlos
    { id: 'cinco', icono: '🌳', nombre: 'Cinco de cinco', que: 'Una planta con hoja, flor, fruto, tallo y entera', pista: 'Una planta, completa', metas: [1], secreto: true },
    { id: 'viejo', icono: '🔁', nombre: 'Viejo conocido', que: 'La misma especie en tres meses distintos', pista: 'Vuelva a encontrarse con alguien', metas: [1], secreto: true }
];

const NIVELES = ['bronce', 'plata', 'oro'];

const RANGOS = [
    { nombre: 'Caminante', desde: 0 },
    { nombre: 'Explorador', desde: 4 },
    { nombre: 'Rastreador', desde: 10 },
    { nombre: 'Naturalista', desde: 18 },
    { nombre: 'Guardabosques', desde: 28 },
    { nombre: 'Leyenda del monte', desde: 38 }
];

const LLAVE_VISTOS = 'cuaderno-logros';


/* ===== CONTAR =====
   Todo sale de los registros, las rutas y las fotos. */

function sinTildes(texto) {
    return (texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim();
}

function especieDe(hallazgo) {
    return sinTildes(hallazgo.cientifico || hallazgo.nombre);
}

// ¿Su adivinanza coincide con lo que se reconoció? Basta el género
// (la primera palabra del científico) o una palabra del nombre común.
function acerto(hallazgo) {
    const ficha = hallazgo.ficha;
    const adivinanza = sinTildes(hallazgo.adivinanza);
    if (!ficha || !ficha.encontrado || adivinanza.length < 3) {
        return false;
    }
    const genero = sinTildes(ficha.cientifico).split(' ')[0];
    const palabras = sinTildes(ficha.nombre).split(/\s+/).filter((cada) => cada.length >= 4);
    const suyas = adivinanza.split(/\s+/);
    return (genero.length >= 4 && suyas.includes(genero))
        || palabras.some((cada) => suyas.includes(cada));
}

function horaEnMinutos(hora) {
    const [h, m] = (hora || '').split(':').map(Number);
    return Number.isFinite(h) ? h * 60 + (m || 0) : null;
}

function diaDe(hallazgo) {
    return new Date(hallazgo.creado || 0).toDateString();
}

// Semanas desde 1970, empezando el lunes
function semanaDe(hallazgo) {
    return Math.floor(((hallazgo.creado || 0) / 86400000 + 3) / 7);
}

function mesDe(hallazgo) {
    const fecha = new Date(hallazgo.creado || 0);
    return `${fecha.getFullYear()}-${fecha.getMonth()}`;
}

function especiesDelTipo(hallazgos, tipo) {
    return new Set(hallazgos.filter((cada) => cada.tipo === tipo).map(especieDe).filter(Boolean)).size;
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

// Cuántas partes distintas (hoja, flor…) tiene cada planta
async function partesPorPlanta(hallazgos) {
    const plantas = hallazgos.filter((cada) => cada.tipo === 'planta' && cada.fotos.length > 1);
    return Promise.all(plantas.map(async (planta) => {
        const fotos = await Promise.all(planta.fotos.map((id) => guardado.leer('fotos', id)));
        return new Set(fotos.filter((cada) => cada && cada.parte).map((cada) => cada.parte)).size;
    }));
}

async function contar() {
    const hallazgos = await guardado.todos('hallazgos');
    const salidas = await guardado.todos('salidas');
    const partes = await partesPorPlanta(hallazgos);

    // Repaso: la racha de cada especie es la de su registro más repasado
    const rachas = new Map();
    hallazgos.forEach((cada) => {
        const especie = especieDe(cada);
        if (especie) {
            rachas.set(especie, Math.max(rachas.get(especie) || 0, cada.repaso?.racha || 0));
        }
    });

    // Días con los cuatro tipos
    const tiposPorDia = new Map();
    hallazgos.forEach((cada) => {
        const dia = diaDe(cada);
        tiposPorDia.set(dia, (tiposPorDia.get(dia) || new Set()).add(cada.tipo));
    });

    // Meses distintos de cada especie
    const mesesPorEspecie = new Map();
    hallazgos.forEach((cada) => {
        const especie = especieDe(cada);
        if (especie) {
            mesesPorEspecie.set(especie, (mesesPorEspecie.get(especie) || new Set()).add(mesDe(cada)));
        }
    });

    const minutos = hallazgos.map((cada) => horaEnMinutos(cada.hora)).filter((cada) => cada !== null);

    return {
        herbolario: especiesDelTipo(hallazgos, 'planta'),
        avistador: especiesDelTipo(hallazgos, 'animal'),
        cartografo: hallazgos.filter((cada) => cada.tipo === 'lugar').length,
        coleccionista: hallazgos.filter((cada) => cada.tipo === 'curiosa').length,
        caminante: salidas.filter((cada) => (cada.etapa || (cada.horaRegreso ? 'terminada' : '')) === 'terminada').length,
        ojo: hallazgos.filter(acerto).length,
        botanico: partes.filter((cada) => cada >= 3).length,
        memoria: [...rachas.values()].filter((cada) => cada >= 2).length,
        dibujante: hallazgos.filter((cada) => cada.dibujo).length,
        madrugador: minutos.filter((cada) => cada < 7 * 60).length,
        nocturno: minutos.filter((cada) => cada >= 18 * 60 + 30).length,
        todoterreno: [...tiposPorDia.values()].filter((cada) => cada.size === 4).length,
        constante: mayorRacha(hallazgos.map(semanaDe)),
        cinco: partes.some((cada) => cada >= 5) ? 1 : 0,
        viejo: [...mesesPorEspecie.values()].some((cada) => cada.size >= 3) ? 1 : 0
    };
}


/* ===== RESULTADO ===== */

// Cada logro con su nivel (0 = todavía nada) y lo que falta para el siguiente
export async function calcularLogros() {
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
    const posicion = RANGOS.filter((rango) => estrellas >= rango.desde).length - 1;

    return {
        logros,
        estrellas,
        rango: RANGOS[posicion],
        siguienteRango: RANGOS[posicion + 1] || null
    };
}

export function nombreNivel(logro, nivel = logro.nivel) {
    if (logro.secreto) {
        return 'secreto';
    }
    return NIVELES[nivel - 1] || '';
}


/* ===== LAS NUEVAS =====
   Compara con lo que ya se mostró. La primera vez solo se anota
   (para no soltar diez medallas juntas de registros viejos). */

export async function medallasNuevas() {
    const resultado = await calcularLogros();
    const ganadas = resultado.logros.flatMap((logro) =>
        Array.from({ length: logro.nivel }, (_, i) => `${logro.id}:${i + 1}`));

    const guardadas = localStorage.getItem(LLAVE_VISTOS);
    localStorage.setItem(LLAVE_VISTOS, JSON.stringify({ ganadas, rango: resultado.rango.nombre }));
    if (guardadas === null) {
        return { nuevas: [], rangoNuevo: null, resultado };
    }

    const antes = JSON.parse(guardadas);
    const vistas = new Set(antes.ganadas || []);
    // Si subió dos niveles de una, solo se muestra el más alto
    const nuevas = resultado.logros
        .filter((logro) => logro.nivel > 0 && !vistas.has(`${logro.id}:${logro.nivel}`))
        .map((logro) => ({ logro, nivel: logro.nivel }));

    const rangoNuevo = antes.rango && antes.rango !== resultado.rango.nombre
        && RANGOS.findIndex((cada) => cada.nombre === resultado.rango.nombre) > RANGOS.findIndex((cada) => cada.nombre === antes.rango)
        ? resultado.rango
        : null;

    return { nuevas, rangoNuevo, resultado };
}
