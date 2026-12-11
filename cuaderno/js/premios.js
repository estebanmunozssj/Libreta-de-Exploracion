/* ===== PREMIOS =====
   Misiones en el inicio, "lo que le falta" y las celebraciones. */

import * as guardado from './guardado.js';
import { misionesDeLaSemana, misionesNuevas } from './misiones.js';
import { calcularLogros, logroMasCerca, nombreNivel } from './logros.js';
import { datosDeColeccion, datosDeRuta, paraLetraJuego, plural, numeroLamina, portadaDe } from './especies.js';
import { revisarMedallas, pintarRango } from './medallero.js';
import { avisar, crear, abrirDialogo } from './avisos.js';
import { compartir } from './compartir.js';


/* ===== MISIONES EN EL INICIO ===== */

const listaMisiones = document.querySelector('[data-misiones-lista]');
const textoQuedan = document.querySelector('[data-misiones-quedan]');
const textoRacha = document.querySelector('[data-misiones-racha]');
const textoCerca = document.querySelector('[data-rango-cerca]');

const NIVELES_MISION = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil' };

function misionDe(mision) {
    const item = crear('li', 'mision');
    item.dataset.cumplida = String(mision.cumplida);
    item.dataset.nivel = mision.nivel;

    item.append(crear('span', 'mision__icono', mision.icono));

    const cuerpo = crear('span', 'mision__cuerpo');
    cuerpo.append(crear('span', 'mision__texto', mision.texto));
    const barra = crear('span', 'rango__barra');
    const relleno = crear('span', 'rango__relleno');
    relleno.style.width = `${Math.round((mision.valor / mision.meta) * 100)}%`;
    barra.append(relleno);
    cuerpo.append(barra);
    item.append(cuerpo);

    const estado = crear('span', 'mision__estado', mision.cumplida ? '✓' : `${mision.valor}/${mision.meta}`);
    estado.setAttribute('aria-label', mision.cumplida ? 'Cumplida' : `${mision.valor} de ${mision.meta}`);
    item.append(estado);
    item.title = NIVELES_MISION[mision.nivel];
    return item;
}

function textoDeRacha({ racha, activaEstaSemana }) {
    if (racha === 0) {
        return 'Registre algo esta semana y empieza una racha 🔥';
    }
    const semanas = plural(racha, 'semana', 'semanas');
    if (!activaEstaSemana) {
        return `🔥 Racha de ${semanas}: registre algo antes del domingo para no perderla`;
    }
    return racha === 1
        ? '🔥 Primera semana de racha: vuelva la próxima para sumar'
        : `🔥 Racha de ${semanas} seguidas`;
}

let ultimaSemana = null;

export async function pintarMisiones() {
    const [datos, resultado] = await Promise.all([misionesDeLaSemana(), calcularLogros()]);
    ultimaSemana = datos;
    listaMisiones.replaceChildren(...datos.misiones.map(misionDe));
    textoQuedan.textContent = paraLetraJuego(datos.diasQuedan === 1 ? 'Último día' : `Quedan ${datos.diasQuedan} días`);
    textoRacha.textContent = textoDeRacha(datos);
    textoRacha.dataset.peligro = String(datos.racha > 0 && !datos.activaEstaSemana);

    // El rango va antes que cualquier premio, si no se ve el viejo detrás
    pintarRango(resultado);
    const cerca = logroMasCerca(resultado);
    textoCerca.hidden = !cerca;
    if (cerca) {
        textoCerca.textContent = `${cerca.logro.icono} ${cerca.texto} para ${cerca.logro.nombre} de ${cerca.nivel}`;
    }
    return { datos, resultado };
}

document.querySelector('[data-accion="lamina-semana"]').addEventListener('click', async () => {
    compartir('semana', ultimaSemana || await misionesDeLaSemana());
});


/* ===== LA VENTANA DEL PREMIO ===== */

const ventana = document.querySelector('[data-premio]');
const rotulo = ventana.querySelector('[data-premio-rotulo]');
const figura = ventana.querySelector('[data-premio-figura]');
const tituloPremio = ventana.querySelector('[data-premio-titulo]');
const textoPremio = ventana.querySelector('[data-premio-texto]');
const avance = ventana.querySelector('[data-premio-avance]');
const avanceTexto = ventana.querySelector('[data-premio-avance-texto]');
const avanceRelleno = ventana.querySelector('[data-premio-avance-relleno]');
const botonLamina = ventana.querySelector('[data-premio-lamina]');

let laminaDelPremio = null;
let direccionFigura = null;

botonLamina.addEventListener('click', () => {
    if (laminaDelPremio) {
        laminaDelPremio();
    }
});

ventana.addEventListener('close', () => {
    if (direccionFigura) {
        URL.revokeObjectURL(direccionFigura);
        direccionFigura = null;
    }
});

function mostrarPremio({ etiqueta, foto, icono, titulo, texto, progreso, lamina }) {
    rotulo.textContent = paraLetraJuego(etiqueta);
    figura.replaceChildren();
    if (foto) {
        direccionFigura = URL.createObjectURL(foto);
        const imagen = crear('img', 'premio__foto');
        imagen.src = direccionFigura;
        imagen.alt = '';
        figura.append(imagen);
    } else {
        figura.append(crear('span', 'premio__icono', icono));
    }
    tituloPremio.textContent = titulo;
    textoPremio.textContent = texto;

    avance.hidden = !progreso;
    if (progreso) {
        avanceTexto.textContent = progreso.texto;
        avanceRelleno.style.width = '0%';
        // Dos cuadros después de abrir, para que se vea subir
        requestAnimationFrame(() => requestAnimationFrame(() => {
            avanceRelleno.style.width = `${progreso.porcentaje}%`;
        }));
    }

    laminaDelPremio = lamina;
    botonLamina.hidden = !lamina;

    navigator.vibrate?.([30, 50, 30, 50, 60]);
    return abrirDialogo(ventana);
}


/* ===== ESPECIE NUEVA ===== */

async function progresoDelTipo(tipo) {
    const resultado = await calcularLogros();
    const logro = resultado.logros.find((cada) => cada.tipo === tipo);
    if (!logro) {
        return null;
    }
    if (!logro.siguiente) {
        return { texto: `${logro.icono} ${logro.nombre}: completo`, porcentaje: 100 };
    }
    const faltan = logro.siguiente - logro.valor;
    return {
        texto: `${logro.icono} ${logro.nombre}: ${logro.valor} de ${logro.siguiente} para ${nombreNivel(logro, logro.nivel + 1)}${faltan === 1 ? ' · ¡le falta 1!' : ''}`,
        porcentaje: Math.round((logro.valor / logro.siguiente) * 100)
    };
}

export async function celebrarSiEsNueva(hallazgo) {
    if (!hallazgo.nombre || hallazgo.celebrado) {
        return;
    }
    const coleccion = await datosDeColeccion(hallazgo);

    if (!coleccion.primera) {
        if (coleccion.veces > 1) {
            avisar(`${hallazgo.nombre}: ya la ha visto ${coleccion.veces} veces`);
        }
        return;
    }

    hallazgo.celebrado = true;
    await guardado.guardar('hallazgos', hallazgo);

    const [portada, progreso] = await Promise.all([
        portadaDe(hallazgo),
        hallazgo.tipo === 'planta' || hallazgo.tipo === 'animal' ? progresoDelTipo(hallazgo.tipo) : null
    ]);
    await mostrarPremio({
        etiqueta: 'Especie nueva',
        foto: portada ? portada.miniatura : null,
        icono: '✨',
        titulo: hallazgo.nombre,
        texto: `Lámina ${numeroLamina(coleccion.numero)} de su libro. Ya van ${coleccion.total} especies.`,
        progreso,
        lamina: () => compartir('registro', hallazgo)
    });
}


/* ===== RUTA TERMINADA ===== */

export async function celebrarRuta(salida) {
    const { deLaRuta, nuevas } = await datosDeRuta(salida);
    const conFoto = deLaRuta.find((cada) => cada.fotos.length);
    const portada = conFoto ? await portadaDe(conFoto) : null;

    const partes = [plural(deLaRuta.length, 'registro', 'registros')];
    if (nuevas.length) {
        partes.push(`${plural(nuevas.length, 'especie nueva', 'especies nuevas')} para su libro`);
    }

    await mostrarPremio({
        etiqueta: 'Ruta terminada',
        foto: portada ? portada.miniatura : null,
        icono: '🥾',
        titulo: salida.nombre || 'Ruta',
        texto: deLaRuta.length
            ? `Trajo ${partes.join(' y ')}. Ahora cuente cómo le fue.`
            : 'Esta vez no registró nada. La próxima, toque «Me encontré algo» en el camino.',
        progreso: null,
        lamina: deLaRuta.length ? () => compartir('ruta', salida) : null
    });
}


/* ===== MISIÓN CUMPLIDA ===== */

async function revisarMisiones() {
    const { datos, resultado } = await pintarMisiones();
    const nuevas = misionesNuevas(datos);
    if (!nuevas.length) {
        return resultado;
    }
    const redonda = datos.cumplidas === 3;
    await mostrarPremio({
        etiqueta: redonda ? '¡Semana redonda!' : 'Misión cumplida',
        icono: redonda ? '🏆' : nuevas[0].icono,
        titulo: nuevas.map((cada) => cada.texto).join(' · '),
        texto: redonda
            ? 'Cumplió las tres misiones de la semana. El lunes salen nuevas.'
            : `Lleva ${datos.cumplidas} de 3 esta semana. ${datos.diasQuedan === 1 ? 'Hoy es el último día.' : `Quedan ${datos.diasQuedan} días.`}`,
        progreso: { texto: `${datos.cumplidas} de 3 misiones`, porcentaje: Math.round((datos.cumplidas / 3) * 100) },
        lamina: () => compartir('semana', datos)
    });
    return resultado;
}

// Primero las misiones, después las medallas
let revisando = false;

export async function revisarPremios() {
    if (revisando) {
        return;
    }
    revisando = true;
    try {
        // Si fallan las misiones, las medallas igual se revisan
        const resultado = await revisarMisiones().catch((error) => console.error(error));
        await revisarMedallas(resultado);
    } finally {
        revisando = false;
    }
}
