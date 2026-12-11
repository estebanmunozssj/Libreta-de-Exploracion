/* ===== SIN SEÑAL E INSTALAR =====
   En iPhone instalarla importa: si no, Safari puede borrar los datos. */


/* ===== 1. QUE ABRA SIN INTERNET ===== */

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch((error) => {
        console.error('No se pudo preparar el modo sin señal', error);
    });
}


/* ===== 2. ¿HAY SEÑAL? ===== */

const senal = document.querySelector('[data-senal]');
const textoSenal = document.querySelector('[data-senal-texto]');

function mostrarSenal() {
    const hay = navigator.onLine;
    senal.dataset.senal = hay ? 'si' : 'no';
    textoSenal.textContent = hay ? 'Con señal' : 'Sin señal';
}

window.addEventListener('online', mostrarSenal);
window.addEventListener('offline', mostrarSenal);
mostrarSenal();


/* ===== 3. INSTALAR ===== */

const cajaInstalar = document.querySelector('[data-instalar]');
const textoIphone = document.querySelector('[data-instalar-iphone]');
const botonInstalar = document.querySelector('[data-instalar-boton]');

const yaInstalada = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);

// iPhone: no hay botón, toca explicarle los pasos
if (!yaInstalada && esIphone) {
    cajaInstalar.hidden = false;
    textoIphone.hidden = false;
}

// Android: Chrome avisa que se puede instalar y se le pone un botón
let pedidoInstalar = null;

window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    pedidoInstalar = evento;
    cajaInstalar.hidden = false;
    botonInstalar.hidden = false;
});

botonInstalar.addEventListener('click', async () => {
    if (!pedidoInstalar) {
        return;
    }
    pedidoInstalar.prompt();
    await pedidoInstalar.userChoice;
    pedidoInstalar = null;
    cajaInstalar.hidden = true;
});

window.addEventListener('appinstalled', () => {
    cajaInstalar.hidden = true;
});
