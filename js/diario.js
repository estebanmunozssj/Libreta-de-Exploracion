'use strict';

/* ===== DIARIO: VER OTRA VEZ =====
   El dibujo "Así florece" se anima una vez al llegar (js/aparecer.js).
   Este botón lo repite: quita la clase, obliga al navegador a
   "olvidar" la animación y la vuelve a poner. */

const florece = document.querySelector('.florece');
const botonOtraVez = document.querySelector('.florece__otra-vez');

if (florece && botonOtraVez && 'IntersectionObserver' in window) {
    // Solo se muestra si hay animación que repetir
    botonOtraVez.hidden = false;

    botonOtraVez.addEventListener('click', () => {
        florece.classList.remove('esta-visible');
        // Leer el tamaño obliga a aplicar el cambio antes de seguir
        void florece.offsetWidth;
        florece.classList.add('esta-visible');
    });
}
