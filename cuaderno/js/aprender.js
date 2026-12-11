/* ===== ¿QUÉ ES? =====
   La parte de "aprender" de un hallazgo:
   1. Esteban escribe qué cree que es (adivinar primero ayuda a recordar).
   2. "Reconocer con la foto" manda la foto de portada al servidor,
      que pregunta a Pl@ntNet (plantas) y a Claude, y devuelve una ficha.
   3. Sin señal queda en fila (hallazgo.reconocer = 'pendiente') y se
      reconoce sola apenas vuelva la señal.
   4. Si la ficha llega cuando él no está mirando, queda tapada
      ("Ya está lista: ver qué es") para que pueda adivinar antes.

   Lo que se guarda en el hallazgo:
   adivinanza   lo que él creía
   ficha        lo que devolvió el servidor (+ cuando y fuente)
   fichaVista   si ya la destapó
   reconocer    'pendiente' mientras espera señal */

import * as guardado from './guardado.js';
import { fotoGrande } from './fotos.js';
import * as blog from './publicar.js';
import { avisar } from './avisos.js';


/* ===== PIEZAS DE LA PANTALLA ===== */

const bloque = document.querySelector('[data-aprender]');
const entradaAdivinanza = bloque.querySelector('[data-aprender-adivinanza]');
const botonReconocer = bloque.querySelector('[data-accion="reconocer"]');
const textoEstado = bloque.querySelector('[data-aprender-estado]');
const botonVerFicha = bloque.querySelector('[data-accion="ver-ficha"]');
const cajaFicha = bloque.querySelector('[data-ficha]');
const campoAdivinar = bloque.querySelector('[data-aprender-adivinar]');
const botonOtra = bloque.querySelector('[data-accion="reconocer-otra"]');

const SEGURIDAD = {
    alta: 'Bastante seguro',
    media: 'Más o menos seguro',
    baja: 'Poco seguro'
};

const ORIGEN = {
    nativa: 'Nativa de aquí',
    introducida: 'Traída de otro lado'
};

// El hallazgo abierto (el mismo objeto que usa cuaderno.js)
let actual = null;
// Qué hacer con "Usar este nombre" y cómo pedir la clave (los pone cuaderno.js)
let alUsar = () => {};
let conClave = async () => null;
// Hallazgos que se están reconociendo ahora mismo
const enCamino = new Set();


/* ===== AYUDANTES ===== */

function crear(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) {
        elemento.className = clase;
    }
    if (texto) {
        elemento.textContent = texto;
    }
    return elemento;
}

function apartado(titulo, contenido) {
    const caja = crear('section', 'ficha__apartado');
    caja.append(crear('h3', 'ficha__subtitulo', titulo));
    caja.append(typeof contenido === 'string' ? crear('p', 'ficha__texto', contenido) : contenido);
    return caja;
}

// Hasta 5 fotos para reconocer: la última de cada parte (hoja, flor…)
// y, si queda espacio, las demás, empezando por la portada
async function fotosParaReconocer(hallazgo) {
    const registros = (await Promise.all(hallazgo.fotos.map((id) => guardado.leer('fotos', id)))).filter(Boolean);
    const porParte = new Map();
    const sueltas = [];

    registros.forEach((cada) => {
        if (cada.parte) {
            porParte.set(cada.parte, cada);
        } else {
            sueltas.push(cada);
        }
    });
    sueltas.sort((a, b) => (b.id === hallazgo.portada) - (a.id === hallazgo.portada));

    const escogidas = [...sueltas.slice(0, 1), ...porParte.values(), ...sueltas.slice(1)].slice(0, 5);
    return Promise.all(escogidas.map(async (cada) => ({ foto: await fotoGrande(cada), parte: cada.parte || '' })));
}


/* ===== PINTAR ===== */

function pintarEstado() {
    const esperando = actual.reconocer === 'pendiente';
    const buscando = enCamino.has(actual.id);

    botonReconocer.disabled = buscando;
    botonReconocer.textContent = actual.ficha ? 'Reconocer otra vez' : 'Reconocer con la foto';

    if (buscando) {
        textoEstado.textContent = 'Mirando la foto…';
    } else if (esperando) {
        textoEstado.textContent = 'Sin señal: se reconoce sola apenas vuelva.';
    } else if (!actual.fotos.length) {
        textoEstado.textContent = 'Tome una foto primero (la hoja o la flor de cerca sirve más).';
    } else {
        textoEstado.textContent = '';
    }
    textoEstado.hidden = textoEstado.textContent === '';

    // Lista pero tapada: primero adivinar
    const tapada = Boolean(actual.ficha) && !actual.fichaVista;
    botonVerFicha.hidden = !tapada;

    // Ya se sabe qué es: sin adivinanza ni botón grande, solo el
    // enlace pequeño por si Pl@ntNet se equivocó
    const sabida = Boolean(actual.ficha && actual.ficha.encontrado) && !tapada;
    campoAdivinar.hidden = sabida;
    botonReconocer.hidden = sabida;
    botonOtra.hidden = !sabida || buscando;
    cajaFicha.hidden = !actual.ficha || tapada;
    if (!cajaFicha.hidden) {
        pintarFicha(actual.ficha);
    }
}

function pintarFicha(ficha) {
    const partes = [];

    if (!ficha.encontrado) {
        partes.push(crear('p', 'ficha__nombre', 'No se alcanza a ver'));
        partes.push(crear('p', 'ficha__texto', ficha.porQue));
        cajaFicha.replaceChildren(...partes);
        return;
    }

    // Encabezado: nombre, científico y qué tan seguro
    const cabeza = crear('header', 'ficha__cabeza');
    cabeza.append(crear('p', 'ficha__nombre', ficha.nombre));
    if (ficha.cientifico) {
        const cientifico = crear('p', 'ficha__cientifico', ficha.cientifico);
        cientifico.lang = 'la';
        cabeza.append(cientifico);
    }
    // Género (la primera palabra del científico) y familia
    const genero = (ficha.cientifico || '').split(' ')[0];
    const grupo = [
        genero ? `Género ${genero}` : '',
        ficha.familia ? `Familia ${ficha.familia}` : ''
    ].filter(Boolean).join(' · ');
    if (grupo) {
        cabeza.append(crear('p', 'ficha__familia', grupo));
    }

    const sellos = crear('p', 'ficha__sellos');
    const seguridad = crear('span', 'ficha__sello', SEGURIDAD[ficha.seguridad] || '');
    seguridad.dataset.seguridad = ficha.seguridad;
    sellos.append(seguridad);
    if (ORIGEN[ficha.origen]) {
        const origen = crear('span', 'ficha__sello', ORIGEN[ficha.origen]);
        origen.dataset.origen = ficha.origen;
        sellos.append(origen);
    }
    cabeza.append(sellos);
    partes.push(cabeza);

    if (ficha.sobreSuAdivinanza) {
        partes.push(crear('p', 'ficha__adivinanza', ficha.sobreSuAdivinanza));
    }
    if (ficha.cuidado) {
        partes.push(crear('p', 'ficha__cuidado', ficha.cuidado));
    }
    if (ficha.porQue) {
        partes.push(apartado('Lo que lo delata', ficha.porQue));
    }
    if (ficha.pistas?.length) {
        const lista = crear('ul', 'ficha__pistas');
        ficha.pistas.forEach((pista) => lista.append(crear('li', '', pista)));
        partes.push(apartado('Para reconocerla solo', lista));
    }
    if (ficha.sobre) {
        partes.push(apartado('Sobre esta planta', ficha.sobre));
    }
    if (ficha.datoCurioso) {
        partes.push(apartado('Dato curioso', ficha.datoCurioso));
    }
    if (ficha.otrasOpciones?.length) {
        const lista = crear('ul', 'ficha__pistas');
        ficha.otrasOpciones.forEach((otra) => {
            const item = crear('li');
            item.append(crear('strong', '', otra.nombre));
            item.append(` (${otra.cientifico}): ${otra.diferencia}`);
            lista.append(item);
        });
        partes.push(apartado('Se puede confundir con', lista));
    }

    const usar = crear('button', 'boton boton--secundario boton--ancho', 'Usar este nombre');
    usar.type = 'button';
    usar.addEventListener('click', () => alUsar(ficha));
    partes.push(usar);

    const FUENTES = {
        plantnet: 'Pl@ntNet',
        'plantnet+wikipedia': 'Pl@ntNet y Wikipedia',
        claude: 'Claude',
        'plantnet+claude': 'Pl@ntNet y Claude'
    };
    const fuente = FUENTES[ficha.fuente] || 'Pl@ntNet';
    partes.push(crear('p', 'ficha__fuente', `Según ${fuente}. Puede equivocarse: confírmelo con lo que vio.`));

    cajaFicha.replaceChildren(...partes);
}


/* ===== RECONOCER ===== */

// Guarda en el hallazgo abierto si es el mismo; si no, en la base
async function cambiar(id, cambios) {
    if (actual && actual.id === id) {
        Object.assign(actual, cambios);
        await guardado.guardar('hallazgos', actual);
        pintarEstado();
        return;
    }
    const otro = await guardado.leer('hallazgos', id);
    if (otro) {
        await guardado.guardar('hallazgos', Object.assign(otro, cambios));
    }
}

async function reconocerHallazgo(hallazgo, clave) {
    const fotos = await fotosParaReconocer(hallazgo);
    if (!fotos.length) {
        throw new Error('Tome una foto primero');
    }
    const salida = hallazgo.salidaId ? await guardado.leer('salidas', hallazgo.salidaId) : null;

    enCamino.add(hallazgo.id);
    if (actual && actual.id === hallazgo.id) {
        pintarEstado();
    }

    try {
        const { ficha, fuente } = await blog.reconocer({
            fotos,
            tipo: hallazgo.tipo,
            adivinanza: hallazgo.adivinanza || '',
            nota: hallazgo.nota || '',
            fecha: salida?.fecha || ''
        }, clave);

        // Si él está mirando este hallazgo, la ficha se destapa de una
        const pantalla = bloque.closest('[data-pantalla]');
        const mirando = actual && actual.id === hallazgo.id && !pantalla.hidden && !document.hidden;
        enCamino.delete(hallazgo.id);
        const cambios = {
            ficha: { ...ficha, fuente, cuando: Date.now() },
            fichaVista: mirando,
            reconocer: null
        };
        // El dato curioso lo pone la ficha (ya no se escribe a mano)
        if (ficha.encontrado && ficha.datoCurioso) {
            cambios.dato = ficha.datoCurioso;
        }
        await cambiar(hallazgo.id, cambios);

        // Si él la está viendo y no le había puesto nombre, se pone solo
        // (con poca seguridad no: mejor que él decida)
        if (mirando && !actual.nombre && ficha.encontrado && ficha.seguridad !== 'baja') {
            await alUsar(ficha);
        }
        return ficha;
    } catch (error) {
        enCamino.delete(hallazgo.id);
        if (actual && actual.id === hallazgo.id) {
            pintarEstado();
        }
        throw error;
    }
}

botonReconocer.addEventListener('click', async () => {
    if (!actual.fotos.length) {
        avisar('Tome una foto primero');
        return;
    }
    if (!blog.hayServidor()) {
        avisar('Falta conectar el servidor');
        return;
    }

    // Sin señal: a la fila
    if (!navigator.onLine) {
        await cambiar(actual.id, { reconocer: 'pendiente' });
        avisar('Sin señal: se reconoce apenas vuelva');
        return;
    }

    const este = actual;
    try {
        await conClave((clave) => reconocerHallazgo(este, clave));
    } catch (error) {
        // Se cayó la señal a mitad de camino: a la fila
        if (!navigator.onLine) {
            await cambiar(este.id, { reconocer: 'pendiente' });
        }
        avisar(error.message);
    }
});

botonOtra.addEventListener('click', () => {
    botonReconocer.click();
});

botonVerFicha.addEventListener('click', async () => {
    await cambiar(actual.id, { fichaVista: true });
    cajaFicha.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

entradaAdivinanza.addEventListener('input', () => {
    actual.adivinanza = entradaAdivinanza.value;
    // cuaderno.js guarda el hallazgo con el "input" del formulario
});


/* ===== FILA SIN SEÑAL =====
   Cuando vuelve la señal (o al abrir la app) se reconocen los que
   quedaron esperando. Solo si la clave está guardada en el celular:
   no se le pide la clave de sorpresa. */

let revisandoFila = false;

export async function procesarFila() {
    const clave = blog.claveGuardada();
    if (revisandoFila || !navigator.onLine || !clave || !blog.hayServidor()) {
        return;
    }
    revisandoFila = true;

    try {
        const pendientes = (await guardado.todos('hallazgos'))
            .filter((cada) => cada.reconocer === 'pendiente' && !enCamino.has(cada.id));

        let listos = 0;
        for (const cada of pendientes) {
            // Si está abierto, se usa ese mismo objeto
            const hallazgo = actual && actual.id === cada.id ? actual : cada;
            try {
                await reconocerHallazgo(hallazgo, clave);
                listos++;
            } catch (error) {
                if (error.claveMala || !navigator.onLine) {
                    break;
                }
            }
        }
        if (listos) {
            avisar(listos === 1 ? 'Ya se reconoció 1 hallazgo' : `Ya se reconocieron ${listos} hallazgos`);
        }
    } finally {
        revisandoFila = false;
    }
}

window.addEventListener('online', procesarFila);


/* ===== DESDE CUADERNO.JS ===== */

// Agregó una parte nueva (hoja, flor…): se vuelve a reconocer para afinar
export function reconocerDeNuevo() {
    if (actual && actual.fotos.length && navigator.onLine && !enCamino.has(actual.id)
        && blog.hayServidor() && blog.claveGuardada()) {
        botonReconocer.click();
    }
}

// Recién escaneado: si hay foto, señal y clave guardada, se reconoce solo
export function reconocerSiSePuede() {
    if (actual && actual.fotos.length && !actual.ficha && navigator.onLine
        && blog.hayServidor() && blog.claveGuardada()) {
        botonReconocer.click();
    }
}


export function iniciarAprender(opciones) {
    alUsar = opciones.alUsar;
    conClave = opciones.conClave;
}

// Se llama al abrir un hallazgo y cuando cambian sus fotos
export function mostrarAprender(hallazgo) {
    actual = hallazgo;
    entradaAdivinanza.value = hallazgo.adivinanza || '';
    pintarEstado();
}
