/* ===== EL CUADERNO: PANTALLAS =====
   Todo se guarda apenas se escribe. Las pantallas van en la dirección
   (#/salida/abc) para que el botón "atrás" del celular funcione. */

import * as guardado from './guardado.js';
import { pedirUbicacion, textoPunto, enlaceMaps, buscarClima } from './ubicacion.js';
import { reducirFoto } from './fotos.js';
import { avisar, confirmar, pedirClave, crear } from './avisos.js';
import { guardarCopia, recuperarCopia } from './copia.js';
import * as blog from './publicar.js';
import { iniciarAprender, mostrarAprender, procesarFila, reconocerSiSePuede, reconocerDeNuevo } from './aprender.js';
import { abrirTipo, pintarLibro, soltarLibro, tipoActual } from './libro.js';
import { abrirLogros } from './medallero.js';
import { revisarPremios, pintarMisiones, celebrarSiEsNueva, celebrarRuta } from './premios.js';
import { compartir } from './compartir.js';
import { etapaDeSalida, fotosDe, imagenDeDibujo, portadaDe, plural } from './especies.js';
import { guiaSiEsNuevo } from './guia.js';
import { abrirRepaso, cerrarRepaso, pintarEntradaRepaso } from './repaso.js';
import { iniciarMenus, menuDe, mostrarMenu, refrescarVecinos } from './menus.js';
import { ideaPorId } from './ideas.js';
import { abrirLiga, pintarLiga, revisarInvitacion } from './liga.js';
import { puntosDe } from './puntos.js';
import { festejar } from './fiesta.js';

const pantallas = {};
document.querySelectorAll('[data-pantalla]').forEach((pantalla) => {
    pantallas[pantalla.dataset.pantalla] = pantalla;
});

const tituloBarra = document.querySelector('[data-barra-titulo]');
const botonVolver = document.querySelector('[data-accion="volver"]');
const formSalida = document.querySelector('[data-formulario="salida"]');
const formHallazgo = document.querySelector('[data-formulario="hallazgo"]');

let salida = null;
let hallazgo = null;
let padre = '#/';


/* ===== AYUDANTES ===== */

function hoy() {
    const fecha = new Date();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function horaActual() {
    return new Date().toTimeString().slice(0, 5);
}

// "2026-12-09" → "mié 9 dic"
function fechaCorta(texto) {
    if (!texto) {
        return 'Sin fecha';
    }
    const [anio, mes, dia] = texto.split('-').map(Number);
    return new Date(anio, mes - 1, dia)
        .toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })
        .replace(/\./g, '');
}

// "2026-12-10" → "jueves 10 de diciembre"
function fechaLarga(texto) {
    if (!texto) {
        return '';
    }
    const [anio, mes, dia] = texto.split('-').map(Number);
    return new Date(anio, mes - 1, dia)
        .toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
}

// "07:05" → "7:05 a. m."
function horaBonita(texto) {
    if (!texto) {
        return '';
    }
    const [hora, minuto] = texto.split(':').map(Number);
    return new Date(2000, 0, 1, hora, minuto)
        .toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
}

// Las fotos se muestran con direcciones temporales (blob:);
// al cambiar de pantalla se sueltan para no llenar la memoria
let direcciones = [];

function direccionDe(blob) {
    const direccion = URL.createObjectURL(blob);
    direcciones.push(direccion);
    return direccion;
}

function soltarDirecciones() {
    direcciones.forEach((direccion) => URL.revokeObjectURL(direccion));
    direcciones = [];
}

// "Guardando…" apenas se escribe y "Guardado ✓" cuando ya quedó en el celular
const avisoGuardado = document.querySelector('[data-guardado]');

function mostrarGuardado(estado) {
    avisoGuardado.hidden = false;
    avisoGuardado.dataset.estado = estado;
    avisoGuardado.textContent = estado === 'listo' ? 'Guardado ✓' : 'Guardando…';
}

// Guarda un rato después de la última tecla (no en cada letra).
// .ahora() guarda ya lo pendiente (antes de salir de la pantalla).
function guardarLuego(guardar) {
    let espera = null;
    let pendiente = false;

    async function hacer() {
        clearTimeout(espera);
        pendiente = false;
        await guardar();
        if (!pendiente) {
            mostrarGuardado('listo');
        }
    }

    function programar() {
        pendiente = true;
        mostrarGuardado('guardando');
        clearTimeout(espera);
        espera = setTimeout(hacer, 400);
    }

    programar.ahora = () => (pendiente ? hacer() : Promise.resolve());
    return programar;
}


/* ===== CAMBIAR DE PANTALLA ===== */

function mostrar(nombre, titulo, volverA) {
    Object.entries(pantallas).forEach(([clave, pantalla]) => {
        pantalla.hidden = clave !== nombre;
    });

    tituloBarra.textContent = titulo;
    avisoGuardado.hidden = true;
    padre = volverA;
    botonVolver.hidden = !volverA;
}

// Para saber si "volver" puede usar el atrás del navegador
let pasos = 0;

// Con el atrás del celular (o el gesto de deslizar) no pasa por el botón
// de volver: lo que estaba escrito hace menos de medio segundo se perdía.
// Se guarda antes de cambiar de pantalla.
async function guardarPendiente() {
    try {
        await guardarSalida.ahora();
        await guardarHallazgo.ahora();
    } catch (error) {
        console.error(error);
    }
}

window.addEventListener('hashchange', async () => {
    pasos += 1;
    await guardarPendiente();
    abrirRuta();
});

// Si cierran la app o cambian a otra justo después de escribir
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        guardarPendiente();
    }
});

// Cambia de pantalla sin dejar la anterior en el historial
// (por ejemplo después de borrar algo: no se puede volver a ello)
function reemplazar(direccion) {
    pasos -= 1;
    location.replace(direccion);
}

// Vuelve a la pantalla anterior (o a la de arriba si se entró directo)
function volver() {
    if (pasos > 0) {
        pasos -= 2;
        history.back();
    } else {
        reemplazar(padre);
    }
}

// Antes de irse, lo que esté pendiente se guarda
botonVolver.addEventListener('click', async () => {
    await guardarSalida.ahora();
    await guardarHallazgo.ahora();
    volver();
});

async function abrirRuta() {
    soltarDirecciones();
    soltarLibro();
    cerrarRepaso();
    const [ruta, id] = location.hash.replace(/^#\/?/, '').split('/');

    try {
        if (ruta === 'salida' && id) {
            await abrirSalida(id);
        } else if (ruta === 'hallazgo' && id) {
            await abrirHallazgo(id);
        } else if (ruta === 'tipo' && id) {
            const datos = await abrirTipo(id);
            mostrar('tipo', datos.plural, '#/');
            revisarPremios();
        } else if (ruta === 'logros') {
            mostrar('logros', 'Logros', '#/');
            await abrirLogros();
        } else if (ruta === 'liga') {
            mostrar('liga', 'Liga', '#/');
            await abrirLiga();
        } else if (ruta === 'repaso') {
            mostrar('repaso', 'Repaso', '#/');
            await abrirRepaso();
        } else {
            await abrirInicio();
            // La primera vez sale la guía; los premios esperan a la próxima
            if (guiaSiEsNuevo()) {
                pintarMisiones();
            } else {
                revisarPremios();
            }
        }
    } catch (error) {
        // Si lo que se buscaba ya no existe (lo borré), vuelve al inicio
        console.error(error);
        reemplazar('#/');
    }

    window.scrollTo(0, 0);
}


/* ===== INICIO ===== */

const listaSalidas = document.querySelector('[data-lista-salidas]');

// La ruta que va "caminando" ahora (o null): los registros nuevos quedan en ella
async function rutaActiva() {
    const salidas = await guardado.todos('salidas');
    return salidas.find((cada) => etapaDeSalida(cada) === 'caminando') || null;
}

async function abrirInicio() {
    mostrar('inicio', 'Bitácora', null);
    pintarEntradaRepaso();
    pintarLiga();
    await pintarLibro(await rutaActiva());

    const salidas = await guardado.todos('salidas');
    const hallazgos = await guardado.todos('hallazgos');

    salidas.sort((a, b) => (b.fecha + b.creada).localeCompare(a.fecha + a.creada));

    listaSalidas.replaceChildren(...salidas.map((cada) => {
        const cuantos = hallazgos.filter((h) => h.salidaId === cada.id).length;

        const item = document.createElement('li');
        const enlace = document.createElement('a');
        enlace.className = 'renglon';
        enlace.href = `#/salida/${cada.id}`;

        const texto = document.createElement('span');
        texto.className = 'renglon__texto';

        const nombre = document.createElement('span');
        nombre.className = 'renglon__nombre';
        nombre.textContent = cada.nombre || 'Salida sin nombre';

        const detalle = document.createElement('span');
        detalle.className = 'renglon__detalle';
        const enCurso = etapaDeSalida(cada) === 'caminando' ? ' · caminando' : '';
        detalle.textContent = `${fechaCorta(cada.fecha)} · ${plural(cuantos, 'registro', 'registros')}${enCurso}`;

        const flecha = document.createElement('span');
        flecha.className = 'renglon__flecha';
        flecha.setAttribute('aria-hidden', 'true');
        flecha.textContent = '→';

        texto.append(nombre, detalle);
        enlace.append(texto, flecha);
        item.append(enlace);
        return item;
    }));

    mostrarEspacio();
}

document.querySelector('[data-accion="nueva-salida"]').addEventListener('click', async () => {
    const salidas = await guardado.todos('salidas');
    const numero = salidas.reduce((mayor, cada) => Math.max(mayor, cada.numero || 0), 0) + 1;

    const nueva = await guardado.guardar('salidas', {
        id: guardado.nuevoId(),
        numero,
        nombre: `Salida ${numero}`,
        fecha: hoy(),
        horaSalida: '',
        horaRegreso: '',
        etapa: 'antes',
        partida: null,
        nombrePartida: '',
        esconderPartida: true,
        destino: null,
        nombreDestino: '',
        clima: null,
        diario: '',
        creada: Date.now()
    });

    // Es lo primero que se guarda: se pide que el navegador no lo borre
    guardado.pedirQueNoSeBorre();
    location.hash = `#/salida/${nueva.id}`;
});

const textoEspacio = document.querySelector('[data-espacio]');

async function mostrarEspacio() {
    const megas = await guardado.espacioUsado();
    textoEspacio.textContent = megas === null ? '' : `Ocupa ${megas.toFixed(1)} MB en este celular.`;
}

document.querySelector('[data-accion="guardar-copia"]').addEventListener('click', async () => {
    try {
        await guardarCopia();
    } catch (error) {
        if (error.name !== 'AbortError') {
            avisar('No se pudo guardar la copia');
        }
    }
});

document.querySelector('[data-recuperar-copia]').addEventListener('change', async (evento) => {
    const archivo = evento.target.files[0];
    evento.target.value = '';
    if (!archivo) {
        return;
    }

    const seguir = await confirmar('Lo que haya en la copia se agrega a este celular. Si algo ya existe, queda la versión de la copia.', 'Recuperar');
    if (!seguir) {
        return;
    }

    try {
        const cuantas = await recuperarCopia(archivo);
        avisar(`Listo: ${plural(cuantas, 'salida recuperada', 'salidas recuperadas')}`);
        abrirRuta();
    } catch (error) {
        avisar('Ese archivo no es una copia del cuaderno');
    }
});


/* ===== PUNTOS DEL MAPA =====
   Muestra lo que dijo el GPS en un bloque [data-lugar]. */

function pintarPunto(bloque, punto, buscando) {
    const texto = bloque.querySelector('[data-punto-texto]');
    const mapa = bloque.querySelector('[data-punto-mapa]');

    if (buscando) {
        texto.textContent = 'Buscando la ubicación…';
        texto.dataset.estado = 'buscando';
        mapa.hidden = true;
        return;
    }

    if (!punto) {
        texto.textContent = 'Todavía sin marcar';
        texto.dataset.estado = 'vacio';
        mapa.hidden = true;
        return;
    }

    texto.textContent = textoPunto(punto);
    texto.dataset.estado = 'listo';
    mapa.href = enlaceMaps(punto);
    mapa.hidden = false;
}

// Pide el GPS y lo deja en objeto[campo]; devuelve true si lo logró
async function marcarPunto(bloque, objeto, campo, almacen) {
    const anterior = objeto[campo];
    pintarPunto(bloque, null, true);

    try {
        objeto[campo] = await pedirUbicacion();
        await guardado.guardar(almacen, objeto);
        avisar(`Ubicación guardada (±${objeto[campo].precision} m)`);
        pintarPunto(bloque, objeto[campo]);
        return true;
    } catch (error) {
        avisar(error.message);
        pintarPunto(bloque, anterior);
        return false;
    }
}


/* ===== UNA SALIDA ===== */

const listaHallazgos = document.querySelector('[data-lista-hallazgos]');
const hallazgosVacio = document.querySelector('[data-hallazgos-vacio]');
const cuentaHallazgos = document.querySelector('[data-cuenta-hallazgos]');
const textoClima = document.querySelector('[data-clima]');
const botonClima = document.querySelector('[data-accion="buscar-clima"]');
const bloquePartida = formSalida.querySelector('[data-lugar="partida"]');
const bloqueDestino = formSalida.querySelector('[data-lugar="destino"]');

const CAMPOS_SALIDA = ['nombre', 'fecha', 'horaSalida', 'horaRegreso', 'nombrePartida', 'nombreDestino', 'diario'];

async function abrirSalida(id) {
    salida = await guardado.leer('salidas', id);
    if (!salida) {
        throw new Error('No existe esa salida');
    }

    mostrar('salida', salida.nombre || 'Salida', '#/');

    CAMPOS_SALIDA.forEach((campo) => {
        formSalida.elements[campo].value = salida[campo] || '';
    });
    formSalida.elements.esconderPartida.checked = salida.esconderPartida;

    pintarPunto(bloquePartida, salida.partida);
    pintarPunto(bloqueDestino, salida.destino);
    pintarClima();
    pintarEtapa();
    await pintarHallazgos();
    pintarPublicacion();

    // Si hay señal y punto pero falta el clima, se busca solo
    if (!salida.clima && navigator.onLine && (salida.partida || salida.destino)) {
        llenarClima(false);
    }
}

const guardarSalida = guardarLuego(async () => {
    await guardado.guardar('salidas', salida);
    tituloBarra.textContent = salida.nombre || 'Salida';
    pintarResumen();
    pintarPublicacion();
});

formSalida.addEventListener('input', () => {
    CAMPOS_SALIDA.forEach((campo) => {
        salida[campo] = formSalida.elements[campo].value;
    });
    salida.esconderPartida = formSalida.elements.esconderPartida.checked;
    guardarSalida();
});

// Los formularios no se envían: todo se guarda solo
formSalida.addEventListener('submit', (evento) => evento.preventDefault());
formHallazgo.addEventListener('submit', (evento) => evento.preventDefault());

// Corregir los puntos a mano (dentro de "Datos de la salida")
bloquePartida.querySelector('[data-accion="marcar-punto"]').addEventListener('click', async () => {
    const listo = await marcarPunto(bloquePartida, salida, 'partida', 'salidas');
    pintarResumen();
    if (listo && !salida.clima && navigator.onLine) {
        llenarClima(false);
    }
});

bloqueDestino.querySelector('[data-accion="marcar-punto"]').addEventListener('click', async () => {
    await marcarPunto(bloqueDestino, salida, 'destino', 'salidas');
    pintarResumen();
});


/* ===== ETAPAS DE LA CAMINATA =====
   antes → caminando → terminada. Cada etapa muestra solo lo que sirve
   en ese momento (lo que tiene data-solo="…"). */

const pantallaSalida = document.querySelector('[data-pantalla="salida"]');
const textoFecha = document.querySelector('[data-salida-fecha]');
const textoNombre = document.querySelector('[data-salida-nombre]');
const textoResumen = document.querySelector('[data-recorrido-resumen]');

function pintarEtapa() {
    const etapa = etapaDeSalida(salida);
    pantallaSalida.dataset.etapa = etapa;
    pantallaSalida.querySelectorAll('[data-solo]').forEach((parte) => {
        parte.hidden = !parte.dataset.solo.split(' ').includes(etapa);
    });
    pintarResumen();
}

// "Salió a las 7:05 a. m. del parque de Yotoco · volvió a las 10:20 a. m."
function pintarResumen() {
    textoFecha.textContent = fechaLarga(salida.fecha);
    textoNombre.textContent = salida.nombre || 'Salida';

    const partes = [];
    if (salida.horaSalida) {
        const desde = salida.nombrePartida ? ` de ${salida.nombrePartida}` : '';
        partes.push(`Salió a las ${horaBonita(salida.horaSalida)}${desde}`);
    }
    if (salida.horaRegreso) {
        const hasta = salida.nombreDestino ? ` hasta ${salida.nombreDestino}` : '';
        partes.push(`llegó${hasta} a las ${horaBonita(salida.horaRegreso)}`);
    }
    if (salida.partida && !salida.nombrePartida) {
        partes.push('punto de partida guardado ✓');
    } else if (!salida.partida && salida.horaSalida) {
        partes.push('sin punto de partida (márquelo en «Datos de la salida»)');
    }
    textoResumen.textContent = partes.join(' · ');
}

async function cambiarEtapa(etapa) {
    salida.etapa = etapa;
    await guardado.guardar('salidas', salida);
    pintarEtapa();
}

// Empezar: hora, punto de partida y clima, de un solo toque
document.querySelector('[data-accion="empezar"]').addEventListener('click', async () => {
    salida.horaSalida = horaActual();
    formSalida.elements.horaSalida.value = salida.horaSalida;
    await cambiarEtapa('caminando');
    avisar('¡A caminar! Buscando dónde está…');

    const listo = await marcarPunto(bloquePartida, salida, 'partida', 'salidas');
    pintarResumen();
    if (listo && navigator.onLine) {
        llenarClima(false);
    }
});

// Terminé: pregunta, marca la llegada y abre el cierre
document.querySelector('[data-accion="terminar-recorrido"]').addEventListener('click', async () => {
    const seguro = await confirmar('¿Ya terminó el recorrido? Se marca aquí el punto de llegada.', 'Sí, terminé');
    if (!seguro) {
        return;
    }

    salida.horaRegreso = horaActual();
    formSalida.elements.horaRegreso.value = salida.horaRegreso;
    await cambiarEtapa('terminada');

    // La llegada se marca mientras se celebra lo que trajo
    const llegada = marcarPunto(bloqueDestino, salida, 'destino', 'salidas');
    await celebrarRuta(salida);

    // El cierre aparece; se lleva la vista hasta allá
    document.querySelector('[data-cierre]').scrollIntoView({ behavior: 'smooth', block: 'start' });
    await llegada;
    pintarResumen();
});

document.querySelector('[data-accion="seguir-caminando"]').addEventListener('click', async () => {
    salida.horaRegreso = '';
    formSalida.elements.horaRegreso.value = '';
    await cambiarEtapa('caminando');
    avisar('Siga caminando: la llegada se marca otra vez al terminar');
});

document.querySelector('[data-accion="guardar-salir"]').addEventListener('click', async () => {
    await guardarSalida.ahora();
    await guardado.guardar('salidas', salida);
    avisar(`«${salida.nombre || 'Salida'}» guardada ✓`);
    volver();
});


/* ===== CLIMA ===== */

function pintarClima() {
    if (salida.clima) {
        const { temperatura, descripcion, hora } = salida.clima;
        textoClima.textContent = `${temperatura} °C · ${descripcion} (a las ${hora})`;
        textoClima.dataset.lleno = '';
        botonClima.hidden = true;
    } else {
        textoClima.textContent = 'El clima se llena solo cuando haya señal.';
        delete textoClima.dataset.lleno;
        botonClima.textContent = 'Buscar el clima';
        botonClima.hidden = !salida.partida;
    }
}

async function llenarClima(avisarErrores) {
    const punto = salida.partida || salida.destino;

    if (!punto) {
        if (avisarErrores) {
            avisar('Primero marque de dónde salió');
        }
        return;
    }
    if (!navigator.onLine) {
        if (avisarErrores) {
            avisar('Sin señal: búsquelo cuando vuelva');
        }
        return;
    }

    const esta = salida;
    botonClima.disabled = true;

    try {
        esta.clima = await buscarClima(punto, esta.fecha || hoy(), esta.horaSalida);
        await guardado.guardar('salidas', esta);
        if (salida === esta) {
            pintarClima();
        }
    } catch (error) {
        if (avisarErrores) {
            avisar('No se pudo traer el clima');
        }
    } finally {
        botonClima.disabled = false;
    }
}

botonClima.addEventListener('click', () => llenarClima(true));


/* ===== HALLAZGOS DE LA SALIDA ===== */

async function pintarHallazgos() {
    const hallazgos = await guardado.buscar('hallazgos', 'salidaId', salida.id);
    hallazgos.sort((a, b) => a.creado - b.creado);

    const items = await Promise.all(hallazgos.map(async (cada) => {
        const item = document.createElement('li');
        const enlace = document.createElement('a');
        enlace.className = 'renglon';
        enlace.dataset.tipo = cada.tipo;
        enlace.href = `#/hallazgo/${cada.id}`;

        // La portada; si no hay, el dibujo; si no, "?"
        const imagen = document.createElement('span');
        imagen.className = 'renglon__imagen';
        const portada = await portadaDe(cada);

        if (portada) {
            const foto = document.createElement('img');
            foto.src = direccionDe(portada.miniatura);
            foto.alt = '';
            imagen.append(foto);
        } else if (cada.dibujo) {
            imagen.append(imagenDeDibujo(cada.dibujo.svg));
        } else {
            imagen.textContent = '?';
        }

        const texto = document.createElement('span');
        texto.className = 'renglon__texto';

        const nombre = document.createElement('span');
        nombre.className = 'renglon__nombre';
        nombre.textContent = cada.nombre || 'Sin nombre todavía';

        const detalle = document.createElement('span');
        detalle.className = 'renglon__detalle';
        const partes = [cada.hora, plural(cada.fotos.length, 'foto', 'fotos')];
        if (cada.dibujo) {
            partes.push('dibujo');
        }
        detalle.textContent = partes.join(' · ');

        texto.append(nombre, detalle);
        enlace.append(imagen, texto);
        item.append(enlace);
        return item;
    }));

    listaHallazgos.replaceChildren(...items);
    hallazgosVacio.hidden = hallazgos.length > 0;
    cuentaHallazgos.textContent = hallazgos.length;
}

document.querySelector('[data-accion="nuevo-hallazgo"]').addEventListener('click', async () => {
    const nuevo = await guardado.guardar('hallazgos', registroNuevo('planta', salida.id));

    location.hash = `#/hallazgo/${nuevo.id}`;

    // La ubicación se toma sola apenas se crea el hallazgo
    tomarUbicacionDe(nuevo);
});

document.querySelector('[data-accion="borrar-salida"]').addEventListener('click', async () => {
    // Si está en el blog, primero se quita de allá (si no, quedaría huérfana)
    if (salida.publicacion) {
        await confirmar('Esta salida está en el blog. Primero toque «Quitar del blog» y después sí la puede borrar.', 'Entendido');
        return;
    }

    const hallazgos = await guardado.buscar('hallazgos', 'salidaId', salida.id);
    const seguro = await confirmar(
        `¿Borrar «${salida.nombre}» y sus ${plural(hallazgos.length, 'hallazgo', 'hallazgos')}? No se puede deshacer.`
    );
    if (!seguro) {
        return;
    }

    for (const cada of hallazgos) {
        await borrarHallazgoCompleto(cada);
    }
    await guardado.borrar('salidas', salida.id);
    avisar('Salida borrada');
    reemplazar('#/');
});


/* ===== EN EL BLOG =====
   Publicar la salida, ver si hay cambios sin publicar y quitarla. */

const estadoPublicacion = document.querySelector('[data-publicacion-estado]');
const progresoPublicacion = document.querySelector('[data-publicacion-progreso]');
const botonPublicar = document.querySelector('[data-accion="publicar"]');
const botonDespublicar = document.querySelector('[data-accion="despublicar"]');

const TEXTOS_ESTADO = {
    'sin-publicar': 'Todavía no está en el blog.',
    'al-dia': 'Publicada',
    'con-cambios': 'Hay cambios que todavía no están en el blog.'
};

async function pintarPublicacion() {
    const esta = salida;
    const estado = await blog.estadoEnElBlog(esta);
    if (salida !== esta) {
        return;
    }

    let texto = TEXTOS_ESTADO[estado];
    if (estado === 'al-dia') {
        const cuando = new Date(esta.publicacion.cuando).toLocaleString('es-CO', {
            day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
        });
        // "9 dic., 3:40 p. m." → "9 dic, 3:40 p. m." (solo se quita el punto del mes)
        texto = `Publicada el ${cuando.replace(/^(\d+ \p{L}+)\./u, '$1')}, al día.`;
    }

    estadoPublicacion.textContent = texto;
    estadoPublicacion.dataset.estado = estado;
    botonPublicar.textContent = estado === 'sin-publicar' ? 'Publicar en el blog' : 'Actualizar en el blog';
    botonPublicar.disabled = estado === 'al-dia';
    botonDespublicar.hidden = estado === 'sin-publicar';
}

// Consigue la clave: la guardada, o la pide (y la prueba)
async function conseguirClave(fallo = false) {
    const guardada = fallo ? null : blog.claveGuardada();
    if (guardada) {
        return guardada;
    }

    const respuesta = await pedirClave(fallo);
    if (!respuesta) {
        return null;
    }
    if (respuesta.recordar) {
        blog.guardarClave(respuesta.clave);
    }
    return respuesta.clave;
}

/* ===== DUEÑO O AMIGO =====
   Con la clave guardada, este celular es el del dueño y ve lo de
   publicar en el blog. Sin ella es de un amigo: todo lo demás funciona
   igual y reconoce plantas sin clave (con un tope al día). */

const textoDueno = document.querySelector('[data-dueno-texto]');
const botonDueno = document.querySelector('[data-accion="conectar-blog"]');

function pintarDueno() {
    const dueno = blog.esDueno();
    document.body.dataset.dueno = dueno ? 'si' : 'no';
    textoDueno.textContent = dueno ? 'Blog conectado en este celular.' : '¿Tiene un blog conectado?';
    botonDueno.textContent = dueno ? 'Desconectar' : 'Conectar';
}

botonDueno.addEventListener('click', async () => {
    if (blog.esDueno()) {
        const seguro = await confirmar('¿Desconectar el blog de este celular? Sus registros no se borran.', 'Desconectar');
        if (seguro) {
            blog.olvidarClave();
            pintarDueno();
        }
        return;
    }
    if (!navigator.onLine) {
        avisar('Necesita señal para conectar el blog');
        return;
    }
    // Se prueba la clave y se guarda aunque no marque "Recordarla":
    // conectar es justamente dejarla en el celular
    try {
        const clave = await conClave(async (posible) => {
            await blog.probarClave(posible);
            return posible;
        });
        if (clave) {
            blog.guardarClave(clave);
            avisar('Blog conectado ✓');
        }
    } catch (error) {
        avisar(error.message);
    }
    pintarDueno();
});

pintarDueno();

// Hace algo con el servidor; si la clave estaba mala, la vuelve a pedir
async function conClave(accion) {
    let clave = await conseguirClave();
    while (clave) {
        try {
            return await accion(clave);
        } catch (error) {
            if (!error.claveMala) {
                throw error;
            }
            blog.olvidarClave();
            clave = await conseguirClave(true);
        }
    }
    return null;
}

function puedePublicar() {
    if (!blog.hayServidor()) {
        avisar('Falta conectar el servidor (INSTALAR.md, paso 4)');
        return false;
    }
    if (!navigator.onLine) {
        avisar('Sin señal: publíquela cuando vuelva');
        return false;
    }
    return true;
}

botonPublicar.addEventListener('click', async () => {
    if (!puedePublicar()) {
        return;
    }
    const esta = salida;
    botonPublicar.disabled = true;

    try {
        const hecho = await conClave((clave) => blog.publicar(esta, clave, (texto) => {
            progresoPublicacion.textContent = texto;
        }));
        if (hecho) {
            avisar('¡Publicada! En un minuto se ve en el blog');
        }
    } catch (error) {
        avisar(error.message);
    } finally {
        progresoPublicacion.textContent = '';
        botonPublicar.disabled = false;
        if (salida === esta) {
            pintarPublicacion();
        }
    }
});

botonDespublicar.addEventListener('click', async () => {
    if (!puedePublicar()) {
        return;
    }
    const seguro = await confirmar('¿Quitar esta salida del blog? Aquí en el cuaderno sigue guardada.', 'Quitar');
    if (!seguro) {
        return;
    }
    const esta = salida;

    try {
        const hecho = await conClave((clave) => blog.despublicar(esta, clave, (texto) => {
            progresoPublicacion.textContent = texto;
        }));
        if (hecho !== null) {
            avisar('Quitada del blog');
        }
    } catch (error) {
        avisar(error.message);
    } finally {
        progresoPublicacion.textContent = '';
        if (salida === esta) {
            pintarPublicacion();
        }
    }
});


/* ===== UN HALLAZGO ===== */

const bloqueUbicacion = formHallazgo.querySelector('[data-lugar="hallazgo"]');
const listaFotos = document.querySelector('[data-lista-fotos]');
const estadoFotos = document.querySelector('[data-fotos-estado]');

// El dato curioso ya no se escribe: lo pone el reconocedor
const CAMPOS_HALLAZGO = ['nombre', 'cientifico', 'hora', 'nota'];

async function abrirHallazgo(id) {
    hallazgo = await guardado.leer('hallazgos', id);
    if (!hallazgo) {
        throw new Error('No existe ese hallazgo');
    }
    // Un registro puede ser suelto (sin ruta)
    salida = hallazgo.salidaId ? await guardado.leer('salidas', hallazgo.salidaId) : null;

    mostrar('hallazgo', hallazgo.nombre || '¿Qué será?', arribaDe(hallazgo));

    CAMPOS_HALLAZGO.forEach((campo) => {
        formHallazgo.elements[campo].value = hallazgo[campo] || '';
    });
    formHallazgo.elements.tipo.value = hallazgo.tipo;
    formHallazgo.elements.esconderUbicacion.checked = hallazgo.esconderUbicacion;
    aplicarTipo();

    pintarPunto(bloqueUbicacion, hallazgo.ubicacion, ubicacionesBuscando.has(hallazgo.id));
    await pintarFotos();

    // Recién escaneado: se reconoce solo
    if (reconocerAlAbrir === hallazgo.id) {
        reconocerAlAbrir = null;
        reconocerSiSePuede();
    }
}

// Lo que cambia con la sección: el menú, la pista del nombre, si lleva
// nombre científico y si se puede reconocer (un lugar no)
const campoCientifico = formHallazgo.querySelector('[data-campo-cientifico]');
const bloqueAprender = formHallazgo.querySelector('[data-aprender]');

function aplicarTipo() {
    const menu = menuDe(hallazgo.tipo);
    formHallazgo.elements.nombre.placeholder = menu.nombre;
    campoCientifico.hidden = !menu.cientifico;
    bloqueAprender.hidden = !menu.aprender;
    mostrarMenu(hallazgo);
}

// A dónde vuelve un registro: a su ruta o a la sección de su tipo
function arribaDe(cada) {
    return cada.salidaId ? `#/salida/${cada.salidaId}` : `#/tipo/${cada.tipo}`;
}


/* ===== REGISTRAR CON LA FOTO =====
   Desde la sección de un tipo: la foto crea el registro, se abre,
   toma la ubicación y (si es planta y hay señal) se reconoce solo. */

let reconocerAlAbrir = null;

function registroNuevo(tipo, salidaId) {
    return {
        id: guardado.nuevoId(),
        salidaId,
        creado: Date.now(),
        hora: horaActual(),
        tipo,
        nombre: '',
        cientifico: '',
        fotos: [],
        portada: null,
        ubicacion: null,
        esconderUbicacion: false,
        dibujo: null,
        dato: '',
        nota: '',
        // Lo del menú de la sección; un misterio empieza sin resolver
        detalles: tipo === 'curiosa' ? { estado: 'misterio' } : {}
    };
}

// Escucho en todo el documento: las tarjetas de ideas se crean después.
// Una idea trae su tipo y deja el menú ya marcado.
document.addEventListener('change', async (evento) => {
    const entrada = evento.target;
    if (!entrada.matches('[data-registrar-foto]')) {
        return;
    }
    const archivo = entrada.files[0];
    entrada.value = '';
    if (!archivo) {
        return;
    }

    const tipo = entrada.dataset.tipo || tipoActual();
    const idea = ideaPorId(entrada.dataset.idea);
    const ruta = await rutaActiva();
    const nuevo = registroNuevo(tipo, ruta ? ruta.id : null);
    if (idea) {
        nuevo.idea = idea.id;
        nuevo.detalles = { ...nuevo.detalles, ...structuredClone(idea.detalles) };
    }
    avisar('Guardando la foto…');

    try {
        const reducida = await reducirFoto(archivo);
        const foto = await guardado.guardar('fotos', {
            id: guardado.nuevoId(),
            hallazgoId: nuevo.id,
            ...reducida
        });
        nuevo.fotos.push(foto.id);
        nuevo.portada = foto.id;
    } catch (error) {
        avisar('Esa foto no se pudo abrir');
        return;
    }

    await guardado.guardar('hallazgos', nuevo);
    guardado.pedirQueNoSeBorre();

    if (tipo === 'planta') {
        reconocerAlAbrir = nuevo.id;
    }
    location.hash = `#/hallazgo/${nuevo.id}`;
    tomarUbicacionDe(nuevo);
});

// "Usar este nombre" de la ficha: llena nombre y científico,
// y el dato curioso solo si estaba vacío
iniciarAprender({
    conClave: (accion) => conClave(accion),
    alUsar: async (ficha) => {
        hallazgo.nombre = ficha.nombre;
        hallazgo.cientifico = ficha.cientifico;
        if (ficha.datoCurioso) {
            hallazgo.dato = ficha.datoCurioso;
        }
        CAMPOS_HALLAZGO.forEach((campo) => {
            formHallazgo.elements[campo].value = hallazgo[campo] || '';
        });
        await guardado.guardar('hallazgos', hallazgo);
        tituloBarra.textContent = hallazgo.nombre;
        mostrarGuardado('listo');
        avisar(`Ahora se llama «${hallazgo.nombre}»`);
    }
});

const guardarHallazgo = guardarLuego(async () => {
    await guardado.guardar('hallazgos', hallazgo);
    tituloBarra.textContent = hallazgo.nombre || '¿Qué será?';
});

formHallazgo.addEventListener('input', (evento) => {
    // Los campos del menú se guardan solos (js/menus.js)
    if (evento.target.matches('[data-fotos], [data-detalle]')) {
        return;
    }

    CAMPOS_HALLAZGO.forEach((campo) => {
        hallazgo[campo] = formHallazgo.elements[campo].value;
    });
    const tipoAntes = hallazgo.tipo;
    hallazgo.tipo = formHallazgo.elements.tipo.value;
    hallazgo.esconderUbicacion = formHallazgo.elements.esconderUbicacion.checked;
    if (hallazgo.tipo !== tipoAntes) {
        pintarPartes();
        aplicarTipo();
    }
    guardarHallazgo();
});

iniciarMenus({ alCambiar: () => guardarHallazgo() });


const botonListo = document.querySelector('[data-accion="guardar-hallazgo"]');
botonListo.addEventListener('click', async () => {
    await guardarHallazgo.ahora();
    await guardado.guardar('hallazgos', hallazgo);
    await celebrarSiEsNueva(hallazgo);
    // Lo que sumó este registro, para que se note cada uno
    const sumo = await puntosDe(await guardado.todos('hallazgos'), hallazgo.id);
    if (sumo) {
        festejar(sumo, botonListo);
    }
    // Los puntos ya salen en la fiesta: el aviso solo confirma
    avisar(`«${hallazgo.nombre || 'Registro'}» guardado ✓`);
    volver();
});

const botonLaminaRegistro = document.querySelector('[data-laminas-registro]');
botonLaminaRegistro.querySelector('[data-accion="lamina-registro"]').addEventListener('click', async () => {
    await guardarHallazgo.ahora();
    compartir('registro', hallazgo);
});
botonLaminaRegistro.querySelector('[data-accion="lamina-que-sera"]').addEventListener('click', async () => {
    await guardarHallazgo.ahora();
    compartir('queSera', hallazgo);
});

document.querySelector('[data-accion="lamina-album"]').addEventListener('click', () => compartir('album'));

document.querySelector('[data-accion="lamina-ruta"]').addEventListener('click', async () => {
    await guardarSalida.ahora();
    compartir('ruta', salida);
});


/* ===== UBICACIÓN DEL HALLAZGO =====
   Se toma sola al crearlo. Si me salgo de la pantalla antes de que
   llegue, igual se guarda en el hallazgo correcto. */

const ubicacionesBuscando = new Set();

async function tomarUbicacionDe(objeto) {
    ubicacionesBuscando.add(objeto.id);
    if (hallazgo && hallazgo.id === objeto.id) {
        pintarPunto(bloqueUbicacion, null, true);
    }

    try {
        const punto = await pedirUbicacion();
        // Se relee por si mientras tanto cambié el nombre u otra cosa
        const actual = (hallazgo && hallazgo.id === objeto.id) ? hallazgo : await guardado.leer('hallazgos', objeto.id);
        if (actual) {
            actual.ubicacion = punto;
            await guardado.guardar('hallazgos', actual);
        }
    } catch (error) {
        avisar(error.message);
    } finally {
        ubicacionesBuscando.delete(objeto.id);
        if (hallazgo && hallazgo.id === objeto.id) {
            pintarPunto(bloqueUbicacion, hallazgo.ubicacion);
            refrescarVecinos();
        }
    }
}

bloqueUbicacion.querySelector('[data-accion="marcar-punto"]').addEventListener('click', async () => {
    await marcarPunto(bloqueUbicacion, hallazgo, 'ubicacion', 'hallazgos');
    refrescarVecinos();
});


/* ===== FOTOS DEL HALLAZGO ===== */

const textoTomarFoto = document.querySelector('[data-tomar-foto-texto]');

async function pintarFotos() {
    mostrarAprender(hallazgo);
    textoTomarFoto.textContent = hallazgo.fotos.length ? 'Otra foto' : 'Tomar foto';
    botonLaminaRegistro.hidden = hallazgo.fotos.length === 0;
    pintarPartes();
    const fotos = await fotosDe(hallazgo);

    listaFotos.replaceChildren(...fotos.map((foto, posicion) => {
        const esPortada = foto.id === hallazgo.portada;

        const item = document.createElement('li');
        item.className = esPortada ? 'foto foto--portada' : 'foto';

        const imagen = document.createElement('img');
        imagen.className = 'foto__imagen';
        // La portada se ve en grande: va la foto completa, no la miniatura.
        // Si la grande ya solo está en la nube y no hay señal, la miniatura.
        if (esPortada && !foto.foto && foto.nube) {
            imagen.src = foto.nube;
            imagen.addEventListener('error', () => {
                imagen.src = direccionDe(foto.miniatura);
            }, { once: true });
        } else {
            imagen.src = direccionDe(esPortada ? foto.foto : foto.miniatura);
        }
        imagen.alt = `Foto ${posicion + 1}`;

        const botones = document.createElement('div');
        botones.className = 'foto__botones';

        const portada = document.createElement('button');
        portada.type = 'button';
        portada.className = 'foto__boton';
        portada.textContent = esPortada ? '★ Portada' : '☆ Portada';
        portada.setAttribute('aria-pressed', String(esPortada));
        portada.addEventListener('click', async () => {
            hallazgo.portada = foto.id;
            await guardado.guardar('hallazgos', hallazgo);
            soltarDirecciones();
            pintarFotos();
        });

        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.className = 'foto__boton';
        quitar.textContent = 'Quitar';
        quitar.addEventListener('click', async () => {
            const seguro = await confirmar('¿Quitar esta foto?', 'Quitar');
            if (!seguro) {
                return;
            }
            hallazgo.fotos = hallazgo.fotos.filter((id) => id !== foto.id);
            if (hallazgo.portada === foto.id) {
                hallazgo.portada = hallazgo.fotos[0] || null;
            }
            await guardado.borrar('fotos', foto.id);
            await guardado.guardar('hallazgos', hallazgo);
            soltarDirecciones();
            pintarFotos();
        });

        if (!esPortada) {
            imagen.addEventListener('click', () => portada.click());
        }

        botones.append(portada, quitar);
        item.append(imagen, botones);
        if (foto.parte) {
            item.append(crear('span', 'foto__parte', NOMBRE_PARTE[foto.parte] || foto.parte));
        }
        return item;
    }));
}

const NOMBRE_PARTE = { hoja: 'Hoja', flor: 'Flor', fruto: 'Fruto', tallo: 'Tallo', planta: 'Entera' };


// Guarda las fotos en el registro; parte = 'hoja', 'flor'… o '' (sin decir)
async function guardarFotosEn(este, archivos, parte = '') {
    for (let i = 0; i < archivos.length; i += 1) {
        estadoFotos.textContent = archivos.length > 1
            ? `Guardando foto ${i + 1} de ${archivos.length}…`
            : 'Guardando la foto…';

        try {
            const reducida = await reducirFoto(archivos[i]);
            const foto = await guardado.guardar('fotos', {
                id: guardado.nuevoId(),
                hallazgoId: este.id,
                parte,
                ...reducida
            });
            este.fotos.push(foto.id);
            if (!este.portada) {
                este.portada = foto.id;
            }
            await guardado.guardar('hallazgos', este);
        } catch (error) {
            avisar('Esa foto no se pudo abrir');
        }
    }

    estadoFotos.textContent = '';
    if (hallazgo === este) {
        soltarDirecciones();
        await pintarFotos();
    }
}

document.querySelectorAll('[data-fotos]').forEach((entrada) => {
    entrada.addEventListener('change', async () => {
        const archivos = Array.from(entrada.files);
        entrada.value = '';
        await guardarFotosEn(hallazgo, archivos);
    });
});


/* ===== PARTES DE LA PLANTA =====
   Cinco casillas (hoja, flor, fruto, tallo, entera). Cada foto queda
   marcada con su parte y se manda así a Pl@ntNet, que acierta mucho
   más con varias partes. Al agregar una, se vuelve a reconocer. */

const bloquePartes = document.querySelector('[data-partes]');
const tituloPartes = document.querySelector('[data-partes-titulo]');
const casillasPartes = bloquePartes.querySelectorAll('[data-parte]');

async function pintarPartes() {
    bloquePartes.hidden = hallazgo.tipo !== 'planta';
    if (bloquePartes.hidden) {
        return;
    }

    const registros = await fotosDe(hallazgo);
    let listas = 0;

    casillasPartes.forEach((casilla) => {
        const ultima = registros.filter((cada) => cada.parte === casilla.dataset.parte).pop();
        const caja = casilla.querySelector('[data-parte-imagen]');
        const vieja = caja.querySelector('img');
        if (vieja) {
            vieja.remove();
        }
        caja.querySelector('svg').style.display = ultima ? 'none' : '';
        if (ultima) {
            const imagen = document.createElement('img');
            imagen.src = direccionDe(ultima.miniatura);
            imagen.alt = '';
            caja.append(imagen);
            listas += 1;
        }
        casilla.classList.toggle('parte--lista', Boolean(ultima));
    });

    tituloPartes.textContent = listas === 0
        ? 'Tome más partes para reconocerla mejor'
        : listas < 3
            ? `${listas} ${listas === 1 ? 'parte' : 'partes'}: con 2 o 3 acierta mucho más`
            : `${listas} partes: buena identificación`;
}

bloquePartes.querySelectorAll('[data-parte-foto]').forEach((entrada) => {
    entrada.addEventListener('change', async () => {
        const archivos = Array.from(entrada.files);
        entrada.value = '';
        if (!archivos.length) {
            return;
        }
        const este = hallazgo;
        await guardarFotosEn(este, archivos, entrada.dataset.parteFoto);
        if (hallazgo === este) {
            reconocerDeNuevo();
        }
    });
});


/* ===== BORRAR UN HALLAZGO ===== */

async function borrarHallazgoCompleto(objeto) {
    for (const id of objeto.fotos) {
        await guardado.borrar('fotos', id);
    }
    await guardado.borrar('hallazgos', objeto.id);
}

document.querySelector('[data-accion="borrar-hallazgo"]').addEventListener('click', async () => {
    const seguro = await confirmar(`¿Borrar «${hallazgo.nombre || 'este hallazgo'}» con sus fotos?`);
    if (!seguro) {
        return;
    }
    const arriba = arribaDe(hallazgo);
    await borrarHallazgoCompleto(hallazgo);
    avisar('Registro borrado');
    reemplazar(arriba);
});


/* ===== ARRANCAR ===== */

// Antes había un "dibujo de campo" hecho de la portada: se borra lo que quedó
async function borrarDibujosViejos() {
    const conDibujo = (await guardado.todos('hallazgos')).filter((cada) => cada.ilustracion);
    for (const cada of conDibujo) {
        await guardado.borrar('fotos', cada.ilustracion.id);
        delete cada.ilustracion;
        await guardado.guardar('hallazgos', cada);
    }
}

borrarDibujosViejos().catch((error) => console.error(error));

// La portada dura lo que tarda su animación (3,2 s desde que se abrió la app),
// o más si la primera pantalla no está lista. Tocarla la salta.
const portada = document.querySelector('[data-portada]');
const DURA_PORTADA = 3200;

function despedirPortada() {
    if (!portada.isConnected || portada.classList.contains('portada--sale')) {
        return;
    }
    portada.classList.add('portada--sale');
    setTimeout(() => portada.remove(), 600);
}

portada.addEventListener('click', despedirPortada);
abrirRuta().finally(() => {
    const espera = Math.max(0, DURA_PORTADA - performance.now());
    setTimeout(despedirPortada, espera);
    // Si llegó con un enlace de liga, la ventana sale cuando ya se ve la app
    setTimeout(revisarInvitacion, espera + 400);
});

// Lo que quedó esperando señal para reconocerse
procesarFila();
