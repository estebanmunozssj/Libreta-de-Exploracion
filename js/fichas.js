'use strict';

/* ===== FICHAS: FILTRAR Y VOLTEAR =====
   Sin este archivo la página igual sirve: se ven todas las cartas
   con su frente y su reverso. Con él:
   1. Las cartas se voltean con su botón.
   2. El buscador y los tipos filtran al instante. */

const formulario = document.querySelector('.filtros');
const listaFichas = document.querySelector('.fichas');
const fichas = document.querySelectorAll('.ficha');
const contador = document.querySelector('[data-contador]');
const mensajeVacio = document.querySelector('.fichas__vacio');


/* ===== 1. VOLTEAR ===== */

if (listaFichas) {
    // Con esta clase el CSS pone las dos caras en el mismo sitio
    listaFichas.classList.add('fichas--volteables');

    fichas.forEach((ficha) => {
        const boton = ficha.querySelector('.ficha__voltear');
        if (!boton) {
            return;
        }

        boton.hidden = false;

        boton.addEventListener('click', () => {
            const volteada = ficha.classList.toggle('esta-volteada');
            boton.setAttribute('aria-pressed', String(volteada));
            boton.textContent = volteada ? 'Ver el frente' : 'Ver el reverso';
        });
    });
}


/* ===== 2. FILTRAR ===== */

// "Guayacán" y "guayacan" deben ser iguales: minúsculas y sin tildes
function normalizar(texto) {
    return texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim();
}

function filtrar() {
    const busqueda = normalizar(formulario.elements.buscar.value);
    const tipo = formulario.elements.tipo.value;
    let visibles = 0;

    fichas.forEach((ficha) => {
        // Busca en el nombre y en el detalle (nombre científico o frase)
        const texto = normalizar(ficha.querySelector('.ficha__texto').textContent);
        const coincideTipo = tipo === '' || ficha.dataset.tipo === tipo;
        const coincideTexto = texto.includes(busqueda);
        const seVe = coincideTipo && coincideTexto;

        ficha.hidden = !seVe;
        if (seVe) {
            visibles += 1;
        }
    });

    contador.textContent = visibles;
    mensajeVacio.hidden = visibles > 0;

    // Cambió el alto de la página: las fotos que se destapan al bajar
    // (js/movimiento.js) necesitan recalcular dónde están
    if (window.ScrollTrigger) {
        ScrollTrigger.refresh();
    }
}

if (formulario && contador && mensajeVacio) {
    // Ya filtra al escribir: el botón "Filtrar" sobra
    formulario.querySelector('.filtros__enviar').hidden = true;

    formulario.addEventListener('input', filtrar);

    // Enter en el buscador no recarga la página
    formulario.addEventListener('submit', (evento) => {
        evento.preventDefault();
        filtrar();
    });

    // "Borrar filtros" limpia el formulario; se filtra justo después
    formulario.addEventListener('reset', () => {
        setTimeout(filtrar);
    });
}
