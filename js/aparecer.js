'use strict';

/* ===== APARECER AL LLEGAR =====
   Todo lo que tenga data-aparecer arranca su animación cuando
   la persona llega a esa parte de la página, no antes.
   Sin JS (o en navegadores viejos) se ve directo como queda al final. */

const porAparecer = document.querySelectorAll('[data-aparecer]');

if (porAparecer.length && 'IntersectionObserver' in window) {
    const vigilante = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
            if (entrada.isIntersecting) {
                entrada.target.classList.add('esta-visible');
                // Ya apareció: no hace falta seguir vigilándolo
                vigilante.unobserve(entrada.target);
            }
        });
    }, {
        // Arranca cuando ya se ve un 30 % de la sección
        threshold: 0.3
    });

    porAparecer.forEach((elemento) => {
        // Estado inicial (escondido) solo si hay JS que lo vaya a mostrar
        elemento.classList.add('por-aparecer');
        vigilante.observe(elemento);
    });
}
