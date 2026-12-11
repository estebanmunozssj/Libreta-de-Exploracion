/* ===== CÓMO FUNCIONA =====
   Tres pasos que salen la primera vez. */

const LLAVE = 'cuaderno-guia-vista';

const ventana = document.querySelector('[data-guia]');
const pasos = [...ventana.querySelectorAll('[data-guia-paso]')];
const puntos = [...ventana.querySelectorAll('[data-guia-puntos] span')];
const botonSiguiente = ventana.querySelector('[data-guia-siguiente]');
const botonSaltar = ventana.querySelector('[data-guia-saltar]');

let actual = 0;

function pintar() {
    pasos.forEach((paso, posicion) => {
        paso.hidden = posicion !== actual;
    });
    puntos.forEach((punto, posicion) => {
        punto.classList.toggle('guia__punto--activo', posicion === actual);
    });
    const ultimo = actual === pasos.length - 1;
    botonSiguiente.textContent = ultimo ? '¡A explorar!' : 'Siguiente';
    botonSaltar.hidden = ultimo;
}

botonSiguiente.addEventListener('click', () => {
    if (actual < pasos.length - 1) {
        actual += 1;
        pintar();
    } else {
        ventana.close();
    }
});

ventana.addEventListener('close', () => {
    localStorage.setItem(LLAVE, 'si');
});

export function abrirGuia() {
    actual = 0;
    pintar();
    ventana.showModal();
}

// La primera vez, sola
export function guiaSiEsNuevo() {
    if (!localStorage.getItem(LLAVE)) {
        abrirGuia();
        return true;
    }
    return false;
}

document.querySelector('[data-accion="abrir-guia"]').addEventListener('click', abrirGuia);
