/* ===== MODO SIN SEÑAL =====
   Este archivo tiene que estar aquí, al lado de index.html y no en js/:
   el navegador solo lo deja cuidar las páginas de su misma carpeta.

   Guarda una copia de la página en el celular. Al abrirla:
   - si hay señal, trae la versión nueva (y renueva la copia)
   - si no hay o tarda más de 3 segundos (señal débil en el monte),
     muestra la copia guardada.
   Si cambio la lista de ARCHIVOS, subir VERSION obliga a renovar todo. */

const VERSION = 'cuaderno-v12';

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
    'js/pulir.js',
    'js/dibujo-svg.js',
    'js/dibujo.js',
    'js/avisos.js',
    'js/copia.js',
    'js/publicar.js',
    'js/aprender.js',
    'js/repaso.js',
    'js/libro.js',
    'js/logros.js',
    'js/medallero.js',
    'js/instalar.js',
    'img/icono.svg',
    'img/icono-180.png',
    'img/icono-192.png',
    'img/icono-512.png'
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

    // Solo lo del cuaderno y las letras de Google
    const esPropio = direccion.origin === self.location.origin;
    const esLetra = direccion.hostname === 'fonts.googleapis.com' || direccion.hostname === 'fonts.gstatic.com';
    if (!esPropio && !esLetra) {
        return;
    }

    evento.respondWith(desdeInternetOCopia(pedido));
});

const ESPERA = 3000;

async function desdeInternetOCopia(pedido) {
    const cajon = await caches.open(VERSION);
    const guardada = await cajon.match(pedido, { ignoreSearch: true });

    const deInternet = fetch(pedido).then((respuesta) => {
        if (respuesta.ok || respuesta.type === 'opaque') {
            cajon.put(pedido, respuesta.clone());
        }
        return respuesta;
    });

    // Sin copia guardada no queda sino esperar a internet
    if (!guardada) {
        return deInternet;
    }

    // Con copia: gana internet si responde rápido; si no, la copia
    const plazo = new Promise((resolver) => setTimeout(() => resolver(guardada), ESPERA));
    return Promise.race([deInternet.catch(() => guardada), plazo]);
}
