/* ===== UBICACIÓN Y CLIMA =====
   El GPS del celular funciona sin datos ni wifi: solo necesita cielo.
   El clima sí necesita internet; si no hay, se busca después. */


/* ===== PEDIR LA UBICACIÓN =====
   Devuelve { lat, lon, precision (metros), hora }.
   Espera hasta 25 segundos: bajo los árboles el GPS se demora. */

const ERRORES_GPS = {
    1: 'No hay permiso para usar la ubicación. Actívelo en los ajustes del navegador.',
    2: 'El celular no encontró la ubicación. Intente en un sitio más despejado.',
    3: 'El GPS se demoró mucho. Intente otra vez.'
};

export function pedirUbicacion() {
    return new Promise((resolver, rechazar) => {
        if (!('geolocation' in navigator)) {
            rechazar(new Error('Este navegador no da la ubicación.'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (posicion) => {
                resolver({
                    lat: Number(posicion.coords.latitude.toFixed(6)),
                    lon: Number(posicion.coords.longitude.toFixed(6)),
                    precision: Math.round(posicion.coords.accuracy),
                    hora: Date.now()
                });
            },
            (error) => rechazar(new Error(ERRORES_GPS[error.code] || 'No se pudo tomar la ubicación.')),
            { enableHighAccuracy: true, timeout: 25000, maximumAge: 15000 }
        );
    });
}


/* ===== ESCONDER EL PUNTO EXACTO =====
   Redondea a una cuadrícula de 0,002° (unos 220 m en Yotoco).
   Se usa en el punto de partida para no mostrar la casa. */

const PASO = 0.002;

export function redondear(punto) {
    return {
        lat: Number((Math.round(punto.lat / PASO) * PASO).toFixed(3)),
        lon: Number((Math.round(punto.lon / PASO) * PASO).toFixed(3))
    };
}


/* ===== TEXTOS Y ENLACES ===== */

export function textoPunto(punto) {
    return `${punto.lat.toFixed(5)}, ${punto.lon.toFixed(5)} · ±${punto.precision} m`;
}

export function enlaceMaps(punto) {
    return `https://www.google.com/maps/search/?api=1&query=${punto.lat},${punto.lon}`;
}


/* ===== CLIMA =====
   Open-Meteo: gratis y sin cuenta. Se le manda la ubicación
   redondeada a 2 decimales (~1 km), no la exacta.
   Trae el clima de la fecha y la hora de la salida, así se puede
   buscar al volver a la casa y sale el de la mañana. */

const CLIMAS = {
    0: 'Despejado',
    1: 'Casi despejado',
    2: 'Parcialmente nublado',
    3: 'Nublado',
    45: 'Niebla',
    48: 'Niebla',
    51: 'Llovizna suave',
    53: 'Llovizna',
    55: 'Llovizna fuerte',
    61: 'Lluvia suave',
    63: 'Lluvia',
    65: 'Lluvia fuerte',
    80: 'Aguacero suave',
    81: 'Aguacero',
    82: 'Aguacero fuerte',
    95: 'Tormenta',
    96: 'Tormenta con granizo',
    99: 'Tormenta con granizo'
};

export async function buscarClima(punto, fecha, hora) {
    const direccion = 'https://api.open-meteo.com/v1/forecast'
        + `?latitude=${punto.lat.toFixed(2)}`
        + `&longitude=${punto.lon.toFixed(2)}`
        + '&hourly=temperature_2m,weather_code'
        + '&timezone=America%2FBogota'
        + `&start_date=${fecha}&end_date=${fecha}`;

    const respuesta = await fetch(direccion);
    if (!respuesta.ok) {
        throw new Error('El servicio del clima no respondió.');
    }
    const datos = await respuesta.json();

    // Las horas vienen como "2026-12-09T07:00"; se busca la de la salida
    const horaRedonda = (hora || '08:00').slice(0, 2) + ':00';
    let posicion = datos.hourly.time.indexOf(`${fecha}T${horaRedonda}`);
    if (posicion === -1) {
        posicion = 8;
    }

    return {
        temperatura: Math.round(datos.hourly.temperature_2m[posicion]),
        descripcion: CLIMAS[datos.hourly.weather_code[posicion]] || 'Sin dato',
        hora: horaRedonda
    };
}
