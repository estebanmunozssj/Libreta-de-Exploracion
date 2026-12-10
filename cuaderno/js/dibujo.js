/* ===== EL RECUADRO PARA DIBUJAR =====
   Un lienzo 4:3 donde se dibuja con el dedo. No se guarda una foto
   del dibujo sino cada trazo (sus puntos, color y grosor); por eso
   se puede deshacer, pulir y sacar un SVG limpio.
   Herramientas:
   - Lápiz:   una línea.
   - Relleno: una forma cerrada pintada por dentro.
   - Borrar:  pasar el dedo encima quita el trazo completo.
   - Calcar foto: la foto del hallazgo queda transparente detrás.
   - Pulir: quita el temblor del dedo (js/pulir.js). */

import { ANCHO, ALTO, FONDO, COLOR_CURVAS, CURVAS, COLORES, estiloDe } from './dibujo-svg.js';
import { distanciaARecta } from './pulir.js';
import { confirmar } from './avisos.js';

const pantalla = document.querySelector('[data-pantalla="dibujo"]');
const marco = pantalla.querySelector('[data-editor-marco]');
const lienzo = pantalla.querySelector('[data-editor-canvas]');
const pincel = lienzo.getContext('2d');

const botonDeshacer = pantalla.querySelector('[data-editor="deshacer"]');
const botonRehacer = pantalla.querySelector('[data-editor="rehacer"]');
const casillaPulir = pantalla.querySelector('[data-editor="pulir"]');
const casillaCalcar = pantalla.querySelector('[data-editor="calcar"]');
const cajaCalcar = pantalla.querySelector('[data-editor-calcar-caja]');
const cajaOpacidad = pantalla.querySelector('[data-editor-opacidad]');
const barraOpacidad = pantalla.querySelector('[data-editor="opacidad"]');
const cajaColores = pantalla.querySelector('[data-editor-colores]');


/* ===== ESTADO =====
   Lo que se está dibujando ahora mismo. */

const estado = {
    trazos: [],
    pasado: [],      // para deshacer
    futuro: [],      // para rehacer
    enCurso: null,   // el trazo que el dedo está haciendo
    dedo: null,      // qué dedo dibuja (los demás se ignoran)
    borroAlgo: false,
    cambios: false,
    foto: null,
    escala: 1,
    alTerminar: null,
    alCancelar: null
};


/* ===== COLORES =====
   Se arman una sola vez a partir de la paleta. */

COLORES.forEach((color, posicion) => {
    const opcion = document.createElement('label');
    opcion.className = 'color';

    const entrada = document.createElement('input');
    entrada.className = 'solo-lector';
    entrada.type = 'radio';
    entrada.name = 'color';
    entrada.value = color.valor;
    entrada.checked = posicion === 0;

    const muestra = document.createElement('span');
    muestra.className = 'color__muestra';
    muestra.style.backgroundColor = color.valor;

    const nombre = document.createElement('span');
    nombre.className = 'solo-lector';
    nombre.textContent = color.nombre;

    muestra.append(nombre);
    opcion.append(entrada, muestra);
    cajaColores.append(opcion);
});

function elegido(nombre) {
    return pantalla.querySelector(`input[name="${nombre}"]:checked`).value;
}


/* ===== TAMAÑO =====
   El lienzo ocupa lo que haya entre la barra de arriba y las
   herramientas, siempre en 4:3. Se dibuja al doble o triple de
   puntos en pantallas finas para que no se vea borroso. */

function ajustarTamano() {
    const estilos = getComputedStyle(marco);
    const espacioAncho = marco.clientWidth - parseFloat(estilos.paddingLeft) - parseFloat(estilos.paddingRight);
    const espacioAlto = marco.clientHeight - parseFloat(estilos.paddingTop) - parseFloat(estilos.paddingBottom);

    const ancho = Math.floor(Math.min(espacioAncho, espacioAlto * (ANCHO / ALTO)));
    const alto = Math.floor(ancho * (ALTO / ANCHO));
    const densidad = Math.min(window.devicePixelRatio || 1, 3);

    if (ancho <= 0) {
        return;
    }

    lienzo.style.width = `${ancho}px`;
    lienzo.style.height = `${alto}px`;
    lienzo.width = Math.round(ancho * densidad);
    lienzo.height = Math.round(alto * densidad);
    estado.escala = (ancho / ANCHO) * densidad;

    pintar();
}

new ResizeObserver(ajustarTamano).observe(marco);


/* ===== PINTAR =====
   Borra todo y vuelve a pintar: fondo, foto para calcar y trazos.
   Usa los mismos caminos que el SVG (js/dibujo-svg.js). */

const caminosGuardados = new WeakMap();

function caminoPintable(trazo, pulido) {
    const guardado = caminosGuardados.get(trazo);
    if (guardado && guardado.pulido === pulido) {
        return guardado;
    }

    const estilo = estiloDe(trazo, pulido);
    const nuevo = { pulido, estilo, camino: new Path2D(estilo.d) };
    caminosGuardados.set(trazo, nuevo);
    return nuevo;
}

function pintarTrazo(trazo, pulido) {
    const { estilo, camino } = caminoPintable(trazo, pulido);

    if (estilo.relleno) {
        pincel.fillStyle = estilo.relleno;
        pincel.fill(camino);
    }
    pincel.strokeStyle = estilo.linea;
    pincel.lineWidth = estilo.grosor;
    pincel.stroke(camino);
}

// La foto cubre todo el recuadro, recortando lo que sobre
function pintarFoto() {
    const foto = estado.foto;
    const escala = Math.max(ANCHO / foto.width, ALTO / foto.height);
    const ancho = foto.width * escala;
    const alto = foto.height * escala;

    pincel.globalAlpha = Number(barraOpacidad.value);
    pincel.drawImage(foto, (ANCHO - ancho) / 2, (ALTO - alto) / 2, ancho, alto);
    pincel.globalAlpha = 1;
}

let pintarPendiente = false;

function pintar() {
    pincel.setTransform(estado.escala, 0, 0, estado.escala, 0, 0);

    pincel.fillStyle = FONDO;
    pincel.fillRect(0, 0, ANCHO, ALTO);

    pincel.strokeStyle = COLOR_CURVAS;
    pincel.lineWidth = 1.2;
    CURVAS.forEach((d) => pincel.stroke(new Path2D(d)));

    if (estado.foto && casillaCalcar.checked) {
        pintarFoto();
    }

    pincel.lineCap = 'round';
    pincel.lineJoin = 'round';

    estado.trazos.forEach((trazo) => pintarTrazo(trazo, casillaPulir.checked));

    // El trazo que se está haciendo va sin pulir: responde más rápido
    // y al soltar el dedo se ve cómo se pule
    if (estado.enCurso) {
        caminosGuardados.delete(estado.enCurso);
        pintarTrazo(estado.enCurso, false);
    }

    pintarPendiente = false;
}

// Mientras el dedo se mueve se pinta una vez por cuadro, no más
function pedirPintar() {
    if (!pintarPendiente) {
        pintarPendiente = true;
        requestAnimationFrame(pintar);
    }
}


/* ===== DESHACER Y REHACER ===== */

function recordar() {
    estado.pasado.push(estado.trazos.slice());
    estado.futuro = [];
    estado.cambios = true;
    actualizarHistoria();
}

function actualizarHistoria() {
    botonDeshacer.disabled = estado.pasado.length === 0;
    botonRehacer.disabled = estado.futuro.length === 0;
}

botonDeshacer.addEventListener('click', () => {
    if (estado.pasado.length > 0) {
        estado.futuro.push(estado.trazos);
        estado.trazos = estado.pasado.pop();
        actualizarHistoria();
        pintar();
    }
});

botonRehacer.addEventListener('click', () => {
    if (estado.futuro.length > 0) {
        estado.pasado.push(estado.trazos);
        estado.trazos = estado.futuro.pop();
        actualizarHistoria();
        pintar();
    }
});


/* ===== BORRAR =====
   Quita el trazo que el dedo toca, uno a la vez y el de más arriba
   primero. Tocar una línea gana sobre tocar el centro de un relleno:
   así se puede borrar una rama sin llevarse la copa de atrás. */

function estaAdentro(punto, puntos) {
    let adentro = false;
    for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i, i += 1) {
        const [xi, yi] = puntos[i];
        const [xj, yj] = puntos[j];
        const cruza = (yi > punto[1]) !== (yj > punto[1])
            && punto[0] < ((xj - xi) * (punto[1] - yi)) / (yj - yi) + xi;
        if (cruza) {
            adentro = !adentro;
        }
    }
    return adentro;
}

// ¿El dedo pasa por la línea (o el borde) del trazo?
function tocaLinea(trazo, punto) {
    const margen = (trazo.herramienta === 'relleno' ? 1 : trazo.grosor / 2) + 8;
    const puntos = trazo.puntos;

    if (puntos.length === 1) {
        return Math.hypot(punto[0] - puntos[0][0], punto[1] - puntos[0][1]) <= margen;
    }

    for (let i = 1; i < puntos.length; i += 1) {
        if (distanciaARecta(punto, puntos[i - 1], puntos[i]) <= margen) {
            return true;
        }
    }
    return false;
}

// El de más arriba que el dedo toca (o -1 si ninguno)
function trazoTocado(punto) {
    for (let i = estado.trazos.length - 1; i >= 0; i -= 1) {
        if (tocaLinea(estado.trazos[i], punto)) {
            return i;
        }
    }
    for (let i = estado.trazos.length - 1; i >= 0; i -= 1) {
        const trazo = estado.trazos[i];
        if (trazo.herramienta === 'relleno' && trazo.puntos.length > 2 && estaAdentro(punto, trazo.puntos)) {
            return i;
        }
    }
    return -1;
}

function borrarEn(punto) {
    const posicion = trazoTocado(punto);
    if (posicion === -1) {
        return;
    }

    if (!estado.borroAlgo) {
        // Un solo "deshacer" por cada pasada del dedo
        recordar();
        estado.borroAlgo = true;
    }
    estado.trazos = estado.trazos.filter((_, i) => i !== posicion);
    pedirPintar();
}


/* ===== EL DEDO =====
   Pointer events sirven igual para dedo, lápiz y mouse.
   Solo cuenta el primer dedo: si la palma toca, se ignora. */

function puntoDe(evento) {
    const caja = lienzo.getBoundingClientRect();
    const x = ((evento.clientX - caja.left) / caja.width) * ANCHO;
    const y = ((evento.clientY - caja.top) / caja.height) * ALTO;
    return [
        Math.max(-5, Math.min(ANCHO + 5, x)),
        Math.max(-5, Math.min(ALTO + 5, y))
    ];
}

lienzo.addEventListener('pointerdown', (evento) => {
    if (estado.dedo !== null) {
        return;
    }

    evento.preventDefault();
    estado.dedo = evento.pointerId;

    // Así el trazo sigue aunque el dedo se salga del recuadro
    try {
        lienzo.setPointerCapture(evento.pointerId);
    } catch (error) {
        // Algunos navegadores no lo permiten; se dibuja igual
    }

    const punto = puntoDe(evento);
    const herramienta = elegido('herramienta');

    if (herramienta === 'borrar') {
        estado.borroAlgo = false;
        borrarEn(punto);
        return;
    }

    estado.enCurso = {
        herramienta,
        color: elegido('color'),
        grosor: Number(elegido('grosor')),
        puntos: [punto]
    };
    pedirPintar();
});

lienzo.addEventListener('pointermove', (evento) => {
    if (evento.pointerId !== estado.dedo) {
        return;
    }

    // El celular junta varios movimientos en uno: se usan todos
    // para que las curvas rápidas no queden en picos
    const juntos = evento.getCoalescedEvents ? evento.getCoalescedEvents() : [];
    const eventos = juntos.length > 0 ? juntos : [evento];

    eventos.forEach((cada) => {
        const punto = puntoDe(cada);

        if (!estado.enCurso) {
            borrarEn(punto);
            return;
        }

        const puntos = estado.enCurso.puntos;
        const anterior = puntos[puntos.length - 1];
        if (Math.hypot(punto[0] - anterior[0], punto[1] - anterior[1]) >= 0.8) {
            puntos.push(punto);
        }
    });

    pedirPintar();
});

function soltar(evento) {
    if (evento.pointerId !== estado.dedo) {
        return;
    }
    estado.dedo = null;

    const trazo = estado.enCurso;
    estado.enCurso = null;

    // Un relleno necesita al menos una forma, no un toque
    const sirve = trazo && (trazo.herramienta !== 'relleno' || trazo.puntos.length > 2);

    if (sirve) {
        recordar();
        estado.trazos = estado.trazos.concat([trazo]);
    }
    pintar();
}

lienzo.addEventListener('pointerup', soltar);
lienzo.addEventListener('pointercancel', soltar);


/* ===== PULIR Y CALCAR ===== */

casillaPulir.addEventListener('change', () => {
    estado.cambios = true;
    pintar();
});

casillaCalcar.addEventListener('change', () => {
    cajaOpacidad.hidden = !casillaCalcar.checked;
    pintar();
});

barraOpacidad.addEventListener('input', pintar);


/* ===== CANCELAR Y LISTO ===== */

pantalla.querySelector('[data-editor="cancelar"]').addEventListener('click', async () => {
    if (estado.cambios) {
        const salir = await confirmar('¿Salir sin guardar los cambios del dibujo?', 'Salir');
        if (!salir) {
            return;
        }
    }
    estado.alCancelar();
});

pantalla.querySelector('[data-editor="listo"]').addEventListener('click', () => {
    estado.alTerminar({
        trazos: estado.trazos,
        pulido: casillaPulir.checked
    });
});


/* ===== ABRIR =====
   Lo llama js/cuaderno.js con el dibujo que ya había (o ninguno)
   y la foto de portada del hallazgo para calcar. */

export async function abrirEditor({ dibujo, foto, alTerminar, alCancelar }) {
    estado.trazos = dibujo ? dibujo.trazos.slice() : [];
    estado.pasado = [];
    estado.futuro = [];
    estado.enCurso = null;
    estado.dedo = null;
    estado.cambios = false;
    estado.alTerminar = alTerminar;
    estado.alCancelar = alCancelar;

    casillaPulir.checked = dibujo ? dibujo.pulido : true;
    actualizarHistoria();

    // Sin foto no hay nada que calcar
    estado.foto = null;
    casillaCalcar.checked = false;
    cajaOpacidad.hidden = true;
    cajaCalcar.hidden = !foto;

    if (foto) {
        estado.foto = await createImageBitmap(foto);
    }

    ajustarTamano();
}
