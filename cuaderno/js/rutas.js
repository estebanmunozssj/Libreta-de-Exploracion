/* ===== RUTAS =====
   Lo que hace que den ganas de salir:
   - en el inicio: los números de todas las rutas, el reto de la próxima
     y cada ruta con el dibujo de su camino
   - en la ruta: un tablero en vivo (tiempo, distancia, registros y el
     camino dibujándose) y el reto que se va llenando */

import * as guardado from './guardado.js';
import { leerCamino, metrosDe, seguirCamino, textoDistancia, todosLosCaminos } from './camino.js';
import { dibujarRuta } from './mapa-ruta.js';
import { avanceDelReto, retoAlAzar, retoPorId } from './retos-ruta.js';
import { etapaDeSalida, plural, primerasVeces } from './especies.js';
import { avisar, crear } from './avisos.js';
import { festejar } from './fiesta.js';
import { VALOR } from './puntos.js';


/* ===== TIEMPOS =====
   Las rutas nuevas guardan empezo/termino (milisegundos). Las viejas solo
   tienen fecha y horas ("07:05"): de ahí se saca. */

function momento(fecha, hora) {
    if (!fecha || !hora) {
        return null;
    }
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const [h, m] = hora.split(':').map(Number);
    return new Date(anio, mes - 1, dia, h, m).getTime();
}

export function empezoDe(salida) {
    return salida.empezo || momento(salida.fecha, salida.horaSalida);
}

export function minutosDe(salida) {
    const inicio = empezoDe(salida);
    if (!inicio) {
        return 0;
    }
    const etapa = etapaDeSalida(salida);
    const fin = salida.termino
        || momento(salida.fecha, salida.horaRegreso)
        || (etapa === 'caminando' ? Date.now() : null);
    return fin ? Math.max(0, (fin - inicio) / 60000) : 0;
}

// 75 → "1 h 15 min"; 8 → "8 min"
export function textoMinutos(minutos) {
    const enteros = Math.floor(minutos);
    if (enteros < 60) {
        return `${enteros} min`;
    }
    const horas = Math.floor(enteros / 60);
    const resto = enteros % 60;
    return resto ? `${horas} h ${resto} min` : `${horas} h`;
}

// Cronómetro: "0:42:15"
function textoReloj(milisegundos) {
    const total = Math.max(0, Math.floor(milisegundos / 1000));
    const h = Math.floor(total / 3600);
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
}


/* ===== DATOS DE UNA RUTA (para el reto y el tablero) ===== */

async function datosDe(salida, puntos) {
    const hallazgos = await guardado.todos('hallazgos');
    const registros = hallazgos.filter((cada) => cada.salidaId === salida.id);
    const nuevas = [...primerasVeces(hallazgos).values()].filter((cada) => cada.salidaId === salida.id);
    const inicio = empezoDe(salida);
    const primero = registros.reduce((menor, cada) => Math.min(menor, cada.creado || Infinity), Infinity);
    return {
        registros,
        nuevas,
        metros: metrosDe(puntos),
        minutos: minutosDe(salida),
        primerMinuto: inicio && primero !== Infinity ? (primero - inicio) / 60000 : null
    };
}

function marcasDe(registros) {
    return registros
        .filter((cada) => cada.ubicacion)
        .map((cada) => ({ lat: cada.ubicacion.lat, lon: cada.ubicacion.lon, tipo: cada.tipo }));
}


/* ===== EL RETO DE LA PRÓXIMA RUTA =====
   Se ve en el inicio antes de salir; la ruta nueva se lo lleva. */

const LLAVE_PROXIMO = 'cuaderno-proximo-reto';

function proximoReto() {
    let reto = retoPorId(localStorage.getItem(LLAVE_PROXIMO));
    if (!reto) {
        reto = retoAlAzar();
        localStorage.setItem(LLAVE_PROXIMO, reto.id);
    }
    return reto;
}

// La ruta nueva se lleva el reto que se estaba mostrando; para la
// siguiente sale otro
export function tomarProximoReto() {
    const reto = proximoReto();
    localStorage.setItem(LLAVE_PROXIMO, retoAlAzar(reto.id).id);
    return reto.id;
}


/* ===== QUÉ HORA ES PARA SALIR ===== */

function consejoDeLaHora(hora = new Date().getHours()) {
    if (hora >= 5 && hora < 8) {
        return '🌅 Amanecer: la hora en que más cantan los pájaros.';
    }
    if (hora >= 8 && hora < 11) {
        return '☀️ Buena luz y todavía fresco: ideal para fotos.';
    }
    if (hora >= 11 && hora < 15) {
        return '🌳 Sol fuerte: busque sombra, quebradas y bosque.';
    }
    if (hora >= 15 && hora < 18) {
        return '🦋 La tarde trae mariposas y luz dorada.';
    }
    if (hora >= 18 && hora < 21) {
        return '🐸 Al anochecer salen ranas y grillos (con linterna y acompañado).';
    }
    return '🌙 De noche mejor planear: mañana temprano es buena hora.';
}


/* ===== EN EL INICIO ===== */

const listaRutas = document.querySelector('[data-lista-salidas]');
const textoNumeros = document.querySelector('[data-rutas-numeros]');
const tarjetaProxima = document.querySelector('[data-proxima]');
const textoHora = document.querySelector('[data-proxima-hora]');
const iconoProximo = document.querySelector('[data-proxima-icono]');
const textoProximo = document.querySelector('[data-proxima-texto]');

function pintarProxima(hayActiva) {
    tarjetaProxima.hidden = hayActiva;
    const reto = proximoReto();
    textoHora.textContent = consejoDeLaHora();
    iconoProximo.textContent = reto.icono;
    textoProximo.textContent = reto.texto;
}

document.querySelector('[data-accion="proximo-reto-otro"]').addEventListener('click', () => {
    localStorage.setItem(LLAVE_PROXIMO, retoAlAzar(proximoReto().id).id);
    pintarProxima(false);
});

function fechaCorta(texto) {
    if (!texto) {
        return 'Sin fecha';
    }
    const [anio, mes, dia] = texto.split('-').map(Number);
    return new Date(anio, mes - 1, dia)
        .toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })
        .replace(/\./g, '');
}

export async function pintarRutas() {
    const salidas = await guardado.todos('salidas');
    const hallazgos = await guardado.todos('hallazgos');
    const caminos = await todosLosCaminos();
    salidas.sort((a, b) => (b.fecha + b.creada).localeCompare(a.fecha + a.creada));

    const hayActiva = salidas.some((cada) => etapaDeSalida(cada) === 'caminando');
    pintarProxima(hayActiva);

    // Los números de todas las rutas juntas
    const metros = salidas.reduce((suma, cada) => suma + metrosDe(caminos.get(cada.id) || []), 0);
    const minutos = salidas.reduce((suma, cada) => suma + minutosDe(cada), 0);
    const partes = [plural(salidas.length, 'ruta', 'rutas')];
    if (metros >= 50) {
        partes.push(textoDistancia(metros));
    }
    if (minutos >= 1) {
        partes.push(textoMinutos(minutos));
    }
    textoNumeros.textContent = salidas.length ? partes.join(' · ') : '';

    listaRutas.replaceChildren(...salidas.map((salida) => {
        const registros = hallazgos.filter((cada) => cada.salidaId === salida.id);
        const puntos = caminos.get(salida.id) || [];
        const etapa = etapaDeSalida(salida);
        const reto = retoPorId(salida.reto);

        const item = document.createElement('li');
        const enlace = crear('a', 'ruta-tarjeta');
        enlace.href = `#/salida/${salida.id}`;
        enlace.dataset.etapa = etapa;

        const dibujo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        dibujo.classList.add('ruta-dibujo', 'ruta-tarjeta__dibujo');
        dibujo.setAttribute('aria-hidden', 'true');
        dibujarRuta(dibujo, puntos, marcasDe(registros), { enVivo: etapa === 'caminando' });

        const texto = crear('span', 'ruta-tarjeta__texto');
        texto.append(crear('span', 'ruta-tarjeta__nombre', salida.nombre || 'Ruta sin nombre'));

        const numeros = [fechaCorta(salida.fecha)];
        const enMetros = metrosDe(puntos);
        if (enMetros >= 50) {
            numeros.push(textoDistancia(enMetros));
        }
        const enMinutos = minutosDe(salida);
        if (enMinutos >= 1 && etapa !== 'antes') {
            numeros.push(textoMinutos(enMinutos));
        }
        numeros.push(plural(registros.length, 'registro', 'registros'));
        texto.append(crear('span', 'ruta-tarjeta__detalle', numeros.join(' · ')));

        if (etapa === 'caminando') {
            texto.append(crear('span', 'ruta-tarjeta__sello ruta-tarjeta__sello--vivo', 'Caminando'));
        } else if (reto && salida.retoCumplido) {
            texto.append(crear('span', 'ruta-tarjeta__sello', `${reto.icono} Reto cumplido`));
        } else if (etapa === 'antes') {
            texto.append(crear('span', 'ruta-tarjeta__sello ruta-tarjeta__sello--apagado', 'Sin empezar'));
        }

        enlace.append(dibujo, texto);
        item.append(enlace);
        return item;
    }));
}


/* ===== EN LA RUTA: TABLERO Y RETO ===== */

const tablero = document.querySelector('[data-tablero]');
const dibujoRuta = tablero.querySelector('[data-ruta-dibujo]');
const notaRuta = tablero.querySelector('[data-ruta-nota]');
const textoTiempo = tablero.querySelector('[data-tablero-tiempo]');
const textoDistanciaRuta = tablero.querySelector('[data-tablero-distancia]');
const textoRegistros = tablero.querySelector('[data-tablero-registros]');

const cajaReto = document.querySelector('[data-reto]');
const iconoReto = cajaReto.querySelector('[data-reto-icono]');
const textoReto = cajaReto.querySelector('[data-reto-texto]');
const avanceReto = cajaReto.querySelector('[data-reto-avance]');
const rellenoReto = cajaReto.querySelector('[data-reto-relleno]');
const cuentaReto = cajaReto.querySelector('[data-reto-cuenta]');
const premioReto = cajaReto.querySelector('[data-reto-premio]');

let abierta = null;      // la salida que se está viendo
let reloj = null;
let ultimosPuntos = [];
let ultimoDatos = null;

function pintarReloj() {
    if (!abierta) {
        return;
    }
    const inicio = empezoDe(abierta);
    const etapa = etapaDeSalida(abierta);
    if (!inicio) {
        textoTiempo.textContent = '0:00:00';
        return;
    }
    const fin = etapa === 'caminando' ? Date.now() : (abierta.termino || inicio + minutosDe(abierta) * 60000);
    textoTiempo.textContent = textoReloj(fin - inicio);
}

async function pintarTablero() {
    const esta = abierta;
    const datos = await datosDe(esta, ultimosPuntos);
    if (abierta !== esta) {
        return;
    }
    ultimoDatos = datos;
    const etapa = etapaDeSalida(esta);

    dibujarRuta(dibujoRuta, ultimosPuntos, marcasDe(datos.registros), { enVivo: etapa === 'caminando' });
    textoDistanciaRuta.textContent = textoDistancia(datos.metros);
    textoRegistros.textContent = datos.registros.length;
    pintarReloj();

    if (etapa === 'caminando') {
        notaRuta.textContent = ultimosPuntos.length < 2
            ? 'Esperando el GPS… el camino se dibuja mientras camina con la app abierta.'
            : 'El camino se dibuja mientras la app está abierta.';
    } else {
        notaRuta.textContent = ultimosPuntos.length < 2 ? 'Esta ruta no tiene camino guardado.' : '';
    }
    notaRuta.hidden = !notaRuta.textContent;

    await pintarReto(datos);
}

async function pintarReto(datos) {
    const salida = abierta;
    const etapa = etapaDeSalida(salida);

    // Las rutas de antes de los retos: si no ha empezado, se le pone uno
    if (!salida.reto && etapa === 'antes') {
        salida.reto = tomarProximoReto();
        await guardado.guardar('salidas', salida);
    }
    const reto = retoPorId(salida.reto);
    cajaReto.hidden = !reto;
    if (!reto) {
        return;
    }

    iconoReto.textContent = reto.icono;
    textoReto.textContent = reto.texto;
    premioReto.textContent = `+${VALOR.reto} PE si lo cumple`;
    avanceReto.hidden = etapa === 'antes';
    cajaReto.dataset.estado = salida.retoCumplido ? 'cumplido' : '';
    if (etapa === 'antes') {
        return;
    }

    const avance = avanceDelReto(reto, datos);
    rellenoReto.style.width = `${salida.retoCumplido ? 100 : avance.porcentaje}%`;
    cuentaReto.textContent = salida.retoCumplido ? '¡Cumplido!' : avance.texto;

    // Se cumplió justo ahora: se celebra una vez
    if (avance.cumplido && !salida.retoCumplido && etapa === 'caminando') {
        salida.retoCumplido = true;
        await guardado.guardar('salidas', salida);
        cajaReto.dataset.estado = 'cumplido';
        cuentaReto.textContent = '¡Cumplido!';
        rellenoReto.style.width = '100%';
        festejar(VALOR.reto, cajaReto);
        avisar(`¡Reto cumplido! ${reto.icono}`);
    }
}

// Antes de salir se puede cambiar el reto
document.querySelector('[data-accion="otro-reto"]').addEventListener('click', async () => {
    if (!abierta || etapaDeSalida(abierta) !== 'antes') {
        return;
    }
    abierta.reto = retoAlAzar(abierta.reto).id;
    await guardado.guardar('salidas', abierta);
    pintarTablero();
});

export async function abrirTablero(salida) {
    soltarTablero();
    abierta = salida;
    ultimosPuntos = await leerCamino(salida.id);
    await pintarTablero();

    if (etapaDeSalida(salida) === 'caminando') {
        // Sigue el GPS y redibuja con cada punto nuevo
        seguirCamino(salida, (puntos) => {
            ultimosPuntos = puntos;
            pintarTablero();
        });
        let vueltas = 0;
        reloj = setInterval(() => {
            pintarReloj();
            // Cada 30 s revisa los retos de tiempo ("45 minutos")
            vueltas += 1;
            if (vueltas % 30 === 0 && ultimoDatos) {
                ultimoDatos.minutos = minutosDe(abierta);
                pintarReto(ultimoDatos);
            }
        }, 1000);
    }
}

// Al salir de la pantalla: el GPS sigue (la ruta sigue andando), el reloj no
export function soltarTablero() {
    clearInterval(reloj);
    reloj = null;
    if (abierta && etapaDeSalida(abierta) === 'caminando') {
        seguirCamino(abierta, null);
    }
    abierta = null;
}
