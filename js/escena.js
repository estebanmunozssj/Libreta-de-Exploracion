'use strict';

/* ===== PAUSA DE LA ESCENA =====
   Botón para congelar las animaciones (norma de accesibilidad:
   todo lo que se mueve más de 5 segundos debe poder pausarse). */

const portada = document.querySelector('.portada');
const botonPausa = document.querySelector('.portada__pausa');

if (portada && botonPausa) {
    botonPausa.hidden = false;

    botonPausa.addEventListener('click', () => {
        const estaQuieta = portada.classList.toggle('esta-quieta');
        botonPausa.setAttribute('aria-pressed', String(estaQuieta));
        botonPausa.textContent = estaQuieta ? 'Mover' : 'Pausar';
    });
}


/* ===== AHORRO DE BATERÍA =====
   Cuando la escena sale de la pantalla (la persona bajó a leer),
   las animaciones se detienen solas y vuelven al subir. */

if (portada && 'IntersectionObserver' in window) {
    const vigilante = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
            portada.classList.toggle('fuera-de-vista', !entrada.isIntersecting);
        });
    });

    vigilante.observe(portada);
}


/* ===== CUÁNTOS HALLAZGOS HAY EN LA ESCENA =====
   Cuenta los dibujos puestos (sin repetir: la iguana y su etiqueta
   son dos piezas con el mismo nombre) y escribe el número. */

const numeroPiezas = document.querySelector('[data-piezas-puestas]');

if (numeroPiezas) {
    const puestas = new Set(
        [...document.querySelectorAll('.pieza--puesta')].map((pieza) => pieza.dataset.pieza)
    );
    const total = puestas.size;
    numeroPiezas.textContent = total;

    const texto = numeroPiezas.nextSibling;
    if (texto && total === 1) {
        texto.textContent = texto.textContent.replace('hallazgos', 'hallazgo');
    }
}
