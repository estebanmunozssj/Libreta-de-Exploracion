/* ===== AVISOS Y VENTANAS ===== */

export function crear(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) {
        elemento.className = clase;
    }
    if (texto !== undefined && texto !== null) {
        elemento.textContent = texto;
    }
    return elemento;
}

// Abre la ventana y espera a que se cierre (devuelve el botón con que cerró)
export function abrirDialogo(dialogo) {
    dialogo.returnValue = '';
    return new Promise((resolver) => {
        dialogo.addEventListener('close', () => resolver(dialogo.returnValue), { once: true });
        dialogo.showModal();
    });
}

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

export async function confirmar(texto, textoSi = 'Borrar') {
    textoPregunta.textContent = texto;
    botonSi.textContent = textoSi;
    return (await abrirDialogo(pregunta)) === 'si';
}


// { clave, recordar } o null si cancela

const dialogoClave = document.querySelector('[data-dialogo-clave]');
const formClave = dialogoClave.querySelector('form');
const errorClave = dialogoClave.querySelector('[data-clave-error]');

export async function pedirClave(conError = false) {
    formClave.reset();
    errorClave.hidden = !conError;
    const boton = await abrirDialogo(dialogoClave);
    const clave = formClave.elements.clave.value;
    if (boton !== 'si' || !clave) {
        return null;
    }
    return { clave, recordar: formClave.elements.recordar.checked };
}
