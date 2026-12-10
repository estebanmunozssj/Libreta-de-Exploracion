'use strict';

/* ===== MENÚ DEL CELULAR =====
   Abre y cierra el panel de enlaces. Sin este archivo
   los enlaces se ven igual, solo que sin botón. */

const menu = document.querySelector('.menu');
const botonMenu = document.querySelector('.menu__boton');

if (menu && botonMenu) {
    // Avisa al CSS que ya hay JS: los enlaces pasan a un panel plegable
    menu.classList.add('menu--plegable');
    botonMenu.hidden = false;

    // Abre o cierra, y deja dicho el estado para lectores de pantalla
    function cambiarMenu(abrir) {
        menu.classList.toggle('esta-abierto', abrir);
        botonMenu.setAttribute('aria-expanded', String(abrir));
    }

    // Tocar el botón: si estaba cerrado abre, si estaba abierto cierra
    botonMenu.addEventListener('click', () => {
        const estaAbierto = botonMenu.getAttribute('aria-expanded') === 'true';
        cambiarMenu(!estaAbierto);
    });

    // Tecla Escape: cierra y devuelve el foco al botón
    document.addEventListener('keydown', (evento) => {
        if (evento.key === 'Escape' && menu.classList.contains('esta-abierto')) {
            cambiarMenu(false);
            botonMenu.focus();
        }
    });

    // Tocar un enlace (por ejemplo "Mapa", que está en la misma página) cierra el panel
    menu.querySelectorAll('.menu__enlace').forEach((enlace) => {
        enlace.addEventListener('click', () => cambiarMenu(false));
    });

    // Tocar fuera del menú también lo cierra
    document.addEventListener('click', (evento) => {
        if (!menu.contains(evento.target)) {
            cambiarMenu(false);
        }
    });
}
