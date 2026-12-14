/* ===== MODO SIN SEÑAL =====
   Este archivo tiene que estar aquí, al lado de index.html y no en js/:
   el navegador solo lo deja cuidar las páginas de su misma carpeta.

   Guarda una copia del cuaderno en el celular y siempre abre desde ahí.
   Subir VERSION hace que se baje todo de nuevo (hacerlo en cada cambio). */

const VERSION = 'cuaderno-v27';

const ARCHIVOS = [
    './',
    'index.html',
    'manifiesto.webmanifest',
    'css/cuaderno.css',
    '../css/estilos.css',
    'js/cuaderno.js',
    'js/guardado.js',
    'js/ubicacion.js',
    'js/fotos.js',
    'js/avisos.js',
    'js/copia.js',
    'js/publicar.js',
    'js/aprender.js',
    'js/repaso.js',
    'js/libro.js',
    'js/logros.js',
    'js/medallero.js',
    'js/especies.js',
    'js/misiones.js',
    'js/laminas.js',
    'js/compartir.js',
    'js/premios.js',
    'js/guia.js',
    'js/menus.js',
    'js/ideas.js',
    'js/puntos.js',
    'js/liga.js',
    'js/fiesta.js',
    'js/camino.js',
    'js/mapa-ruta.js',
    'js/retos-ruta.js',
    'js/rutas.js',
    'unirse.html',
    'css/unirse.css',
    'js/unirse.js',
    'js/instalar.js',
    'img/icono.svg',
    'img/icono-180.png',
    'img/icono-192.png',
    'img/icono-512.png',
    'fuentes/big-shoulders-900.woff2',
    'fuentes/inter.woff2',
    'fuentes/press-start-2p.woff2'
];

// Al instalar: guarda todos los archivos
self.addEventListener('install', (evento) => {
    evento.waitUntil(
        caches.open(VERSION)
            .then((cajon) => cajon.addAll(ARCHIVOS))
            .then(() => self.skipWaiting())
    );
});

// Al activar: borra las copias de versiones viejas
self.addEventListener('activate', (evento) => {
    evento.waitUntil(
        caches.keys()
            .then((nombres) => Promise.all(
                nombres.filter((nombre) => nombre !== VERSION).map((nombre) => caches.delete(nombre))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (evento) => {
    const pedido = evento.request;
    const direccion = new URL(pedido.url);

    // Solo se guardan las lecturas. El clima va siempre por internet.
    if (pedido.method !== 'GET' || direccion.hostname === 'api.open-meteo.com') {
        return;
    }

    // Solo lo del cuaderno
    if (direccion.origin !== self.location.origin) {
        return;
    }

    evento.respondWith(desdeInternetOCopia(pedido, evento));
});

// Primero la copia guardada (abre al instante aunque la señal sea mala)
// y por detrás se trae la nueva para la próxima vez.
async function desdeInternetOCopia(pedido, evento) {
    const cajon = await caches.open(VERSION);
    const guardada = await cajon.match(pedido, { ignoreSearch: true });

    const deInternet = fetch(pedido).then((respuesta) => {
        if (respuesta.ok || respuesta.type === 'opaque') {
            cajon.put(pedido, respuesta.clone());
        }
        return respuesta;
    });

    if (guardada) {
        evento.waitUntil(deInternet.catch(() => null));
        return guardada;
    }
    return deInternet;
}
