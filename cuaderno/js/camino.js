/* ===== EL CAMINO DE LA RUTA =====
   Mientras una ruta va "caminando", el GPS va dejando puntos y con
   ellos se dibuja el camino y se cuentan los metros. Los puntos se
   guardan aparte (cajón "caminos", mismo id que la salida) para que
   el formulario de la salida no los pise al guardar.

   Cada punto es [lat, lon, segundos desde que empezó]. Ojo: con la
   pantalla apagada el celular no deja usar el GPS; al volver a abrir
   la app sigue desde donde está (queda una línea recta en el medio). */

import * as guardado from './guardado.js';

// Con más error que esto el punto salta de un lado a otro
const PRECISION_MAXIMA = 35;
// Pasitos menores que esto son ruido del GPS, no caminar
const PASO_MINIMO = 8;
// Nadie camina a más de 12 m/s (43 km/h): si pasa, el punto está malo
const VELOCIDAD_MAXIMA = 12;
const GUARDAR_CADA = 4;

let siguiendo = null;   // { id, empezo, puntos, vigilante, sinGuardar, avisar }


/* ===== CUENTAS ===== */

const RADIO_TIERRA = 6371000;

export function metrosEntre(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad;
    const dLon = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2
        + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * RADIO_TIERRA * Math.asin(Math.sqrt(h));
}

export function metrosDe(puntos) {
    let total = 0;
    for (let i = 1; i < puntos.length; i += 1) {
        total += metrosEntre(puntos[i - 1], puntos[i]);
    }
    return total;
}

// 850 → "850 m"; 2340 → "2,3 km"
export function textoDistancia(metros) {
    if (metros < 1000) {
        return `${Math.round(metros / 10) * 10} m`;
    }
    return `${(metros / 1000).toFixed(1).replace('.', ',')} km`;
}


/* ===== LEER Y GUARDAR ===== */

export async function leerCamino(id) {
    if (siguiendo && siguiendo.id === id) {
        return siguiendo.puntos;
    }
    const registro = await guardado.leer('caminos', id);
    return registro ? registro.puntos : [];
}

// Todos de una vez, para las tarjetas del inicio
export async function todosLosCaminos() {
    const lista = await guardado.todos('caminos');
    const porId = new Map(lista.map((cada) => [cada.id, cada.puntos]));
    if (siguiendo) {
        porId.set(siguiendo.id, siguiendo.puntos);
    }
    return porId;
}

async function guardarAhora() {
    if (!siguiendo || !siguiendo.sinGuardar) {
        return;
    }
    siguiendo.sinGuardar = 0;
    await guardado.guardar('caminos', { id: siguiendo.id, puntos: siguiendo.puntos });
}

export async function borrarCamino(id) {
    if (siguiendo && siguiendo.id === id) {
        pararCamino();
    }
    await guardado.borrar('caminos', id);
}


/* ===== SEGUIR CON EL GPS =====
   alCambiar(puntos) se llama con cada punto nuevo (para el dibujo). */

export async function seguirCamino(salida, alCambiar) {
    if (siguiendo && siguiendo.id === salida.id) {
        siguiendo.avisar = alCambiar;
        return;
    }
    pararCamino();
    if (!('geolocation' in navigator)) {
        return;
    }

    const empezo = salida.empezo || Date.now();
    const puntos = await leerCamino(salida.id);
    siguiendo = { id: salida.id, empezo, puntos, sinGuardar: 0, avisar: alCambiar, vigilante: null };
    const este = siguiendo;

    este.vigilante = navigator.geolocation.watchPosition(
        (posicion) => recibir(este, posicion),
        () => {
            // Sin permiso o sin cielo: el registro de cada cosa igual pide el suyo
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }
    );
}

function recibir(este, posicion) {
    if (siguiendo !== este) {
        return;
    }
    const { latitude, longitude, accuracy } = posicion.coords;
    if (accuracy > PRECISION_MAXIMA) {
        return;
    }

    const punto = [
        Number(latitude.toFixed(6)),
        Number(longitude.toFixed(6)),
        Math.max(0, Math.round((posicion.timestamp - este.empezo) / 1000))
    ];
    const ultimo = este.puntos[este.puntos.length - 1];
    if (ultimo) {
        const metros = metrosEntre(ultimo, punto);
        const segundos = Math.max(1, punto[2] - ultimo[2]);
        if (metros < PASO_MINIMO || metros / segundos > VELOCIDAD_MAXIMA) {
            return;
        }
    }

    este.puntos.push(punto);
    este.sinGuardar += 1;
    if (este.sinGuardar >= GUARDAR_CADA) {
        guardarAhora().catch((error) => console.error(error));
    }
    if (este.avisar) {
        este.avisar(este.puntos);
    }
}

export function pararCamino() {
    if (!siguiendo) {
        return;
    }
    if (siguiendo.vigilante !== null) {
        navigator.geolocation.clearWatch(siguiendo.vigilante);
    }
    guardarAhora().catch((error) => console.error(error));
    siguiendo = null;
}

export function idSiguiendo() {
    return siguiendo ? siguiendo.id : null;
}

// Al salir de la app se guarda lo que falte
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        guardarAhora().catch((error) => console.error(error));
    }
});
