'use strict';

/* ===== DÍA O NOCHE =====
   Este archivo se carga en el <head> sin defer, a propósito:
   así decide el momento antes de pintar y la escena no "parpadea"
   de noche a día al abrir la página. */

const CLAVE_MOMENTO = 'libreta-momento';

// De 6:00 a. m. a 5:59 p. m. es de día; el resto, de noche
function momentoPorHora() {
    const hora = new Date().getHours();
    return hora >= 6 && hora < 18 ? 'dia' : 'noche';
}

// Pone data-momento en <html>; el CSS cambia los colores con eso
function ponerMomento(momento) {
    document.documentElement.dataset.momento = momento;
}

// Si la persona ya eligió a mano en esta visita, se respeta su elección
let momentoElegido = null;
try {
    momentoElegido = sessionStorage.getItem(CLAVE_MOMENTO);
} catch (error) {
    // Navegador en modo privado sin almacenamiento: se usa la hora
}

ponerMomento(momentoElegido || momentoPorHora());

// Avisa al CSS que hay JavaScript (lo usa el título de la portada)
document.documentElement.classList.add('js');


/* ===== BOTÓN DE DÍA Y NOCHE =====
   Espera a que exista el HTML para encontrar el botón. */

document.addEventListener('DOMContentLoaded', () => {
    const botonMomento = document.querySelector('.momento');

    if (!botonMomento) {
        return;
    }

    botonMomento.hidden = false;

    // El lector de pantalla dice qué pasa al tocarlo
    function actualizarEtiqueta() {
        const esDeDia = document.documentElement.dataset.momento === 'dia';
        botonMomento.setAttribute('aria-label', esDeDia ? 'Ver la escena de noche' : 'Ver la escena de día');
    }

    actualizarEtiqueta();

    botonMomento.addEventListener('click', () => {
        const esDeDia = document.documentElement.dataset.momento === 'dia';
        const nuevoMomento = esDeDia ? 'noche' : 'dia';

        ponerMomento(nuevoMomento);
        actualizarEtiqueta();

        try {
            sessionStorage.setItem(CLAVE_MOMENTO, nuevoMomento);
        } catch (error) {
            // Sin almacenamiento: el cambio dura hasta recargar
        }
    });
});
