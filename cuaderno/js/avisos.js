/* ===== AVISOS =====
   avisar("Guardado"): el mensajito de abajo que se va solo.
   confirmar("¿Borrar?"): la pregunta antes de algo que no se puede deshacer. */

const aviso = document.querySelector('[data-aviso]');
let temporizador = null;

export function avisar(texto) {
    aviso.textContent = texto;
    aviso.classList.add('esta-visible');

    clearTimeout(temporizador);
    temporizador = setTimeout(() => aviso.classList.remove('esta-visible'), 2200);
}


const pregunta = document.querySelector('[data-pregunta]');
const textoPregunta = pregunta.querySelector('[data-pregunta-texto]');
const botonSi = pregunta.querySelector('[data-pregunta-si]');

// Devuelve una promesa: true si tocó el botón rojo, false si no
export function confirmar(texto, textoSi = 'Borrar') {
    textoPregunta.textContent = texto;
    botonSi.textContent = textoSi;
    pregunta.returnValue = '';
    pregunta.showModal();

    return new Promise((resolver) => {
        pregunta.addEventListener('close', () => resolver(pregunta.returnValue === 'si'), { once: true });
    });
}


/* ===== PEDIR LA CLAVE =====
   Devuelve { clave, recordar } o null si cancela.
   conError: muestra "Esa clave no es" (cuando la anterior falló). */

const dialogoClave = document.querySelector('[data-dialogo-clave]');
const formClave = dialogoClave.querySelector('form');
const errorClave = dialogoClave.querySelector('[data-clave-error]');

export function pedirClave(conError = false) {
    formClave.reset();
    errorClave.hidden = !conError;
    dialogoClave.returnValue = '';
    dialogoClave.showModal();

    return new Promise((resolver) => {
        dialogoClave.addEventListener('close', () => {
            const clave = formClave.elements.clave.value;
            if (dialogoClave.returnValue !== 'si' || !clave) {
                resolver(null);
                return;
            }
            resolver({ clave, recordar: formClave.elements.recordar.checked });
        }, { once: true });
    });
}
