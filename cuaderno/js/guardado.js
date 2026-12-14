/* ===== GUARDADO EN EL CELULAR =====
   IndexedDB, con cuatro cajones: salidas, hallazgos (cada uno con su
   salidaId), fotos (cada una con su hallazgoId) y caminos (los puntos
   del GPS de cada ruta, con el mismo id de su salida). */

const NOMBRE = 'libreta-cuaderno';
const VERSION = 2;   // 2: llegaron los caminos

let conexion = null;
let cambios = 0;

// Salidas y hallazgos se leen enteros muchas veces por pantalla: se guardan
// en memoria hasta el próximo cambio. Las fotos no (pesan).
const enMemoria = new Map();
const SE_RECUERDAN = ['salidas', 'hallazgos'];


/* ===== ABRIR ===== */

function abrir() {
    if (conexion) {
        return conexion;
    }

    conexion = new Promise((resolver, rechazar) => {
        const pedido = indexedDB.open(NOMBRE, VERSION);

        pedido.onupgradeneeded = () => {
            const base = pedido.result;

            if (!base.objectStoreNames.contains('salidas')) {
                base.createObjectStore('salidas', { keyPath: 'id' });
            }
            if (!base.objectStoreNames.contains('hallazgos')) {
                const hallazgos = base.createObjectStore('hallazgos', { keyPath: 'id' });
                hallazgos.createIndex('salidaId', 'salidaId');
            }
            if (!base.objectStoreNames.contains('fotos')) {
                const fotos = base.createObjectStore('fotos', { keyPath: 'id' });
                fotos.createIndex('hallazgoId', 'hallazgoId');
            }
            if (!base.objectStoreNames.contains('caminos')) {
                base.createObjectStore('caminos', { keyPath: 'id' });
            }
        };

        pedido.onsuccess = () => {
            const base = pedido.result;
            // Si otra pestaña trae una versión nueva, esta suelta la base
            base.onversionchange = () => {
                base.close();
                conexion = null;
            };
            resolver(base);
        };
        pedido.onerror = () => rechazar(pedido.error);
    });

    return conexion;
}

function esperar(pedido) {
    return new Promise((resolver, rechazar) => {
        pedido.onsuccess = () => resolver(pedido.result);
        pedido.onerror = () => rechazar(pedido.error);
    });
}

async function cajon(nombre, modo = 'readonly') {
    const base = await abrir();
    return base.transaction(nombre, modo).objectStore(nombre);
}


/* ===== LEER ===== */

export async function leer(nombre, id) {
    return esperar((await cajon(nombre)).get(id));
}

export async function todos(nombre) {
    if (!SE_RECUERDAN.includes(nombre)) {
        return esperar((await cajon(nombre)).getAll());
    }
    if (!enMemoria.has(nombre)) {
        const lectura = cajon(nombre).then((almacen) => esperar(almacen.getAll()));
        lectura.catch(() => enMemoria.delete(nombre));
        enMemoria.set(nombre, lectura);
    }
    // Copia de la lista: hay quien la ordena
    return (await enMemoria.get(nombre)).slice();
}

// Varias de una vez, en una sola transacción (las que no existen se saltan)
export async function leerVarios(nombre, ids) {
    const almacen = await cajon(nombre);
    const leidos = await Promise.all(ids.map((id) => esperar(almacen.get(id))));
    return leidos.filter(Boolean);
}

// Ej.: todos los hallazgos de una salida
export async function buscar(nombre, indice, valor) {
    return esperar((await cajon(nombre)).index(indice).getAll(valor));
}


/* ===== GUARDAR Y BORRAR ===== */

export async function guardar(nombre, objeto) {
    objeto.actualizado = Date.now();
    await esperar((await cajon(nombre, 'readwrite')).put(objeto));
    cambiado(nombre);
    return objeto;
}

export async function borrar(nombre, id) {
    await esperar((await cajon(nombre, 'readwrite')).delete(id));
    cambiado(nombre);
}

function cambiado(nombre) {
    cambios += 1;
    enMemoria.delete(nombre);
}

// Guarda el resultado de una cuenta pesada hasta que algo se guarde o se borre.
// Así el inicio no recalcula los logros tres veces seguidas.
export function hastaQueCambie(calcular) {
    let calculadoEn = -1;
    let resultado = null;
    return () => {
        if (calculadoEn !== cambios) {
            calculadoEn = cambios;
            resultado = calcular();
            resultado.catch(() => {
                calculadoEn = -1;
            });
        }
        return resultado;
    };
}


// La hora + algo al azar

export function nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}


// Que el navegador no lo borre cuando le falte espacio

export async function pedirQueNoSeBorre() {
    if (navigator.storage && navigator.storage.persist) {
        return navigator.storage.persist();
    }
    return false;
}

// Cuánto ocupa todo, en megas (para mostrarlo en el inicio)
export async function espacioUsado() {
    if (!navigator.storage || !navigator.storage.estimate) {
        return null;
    }
    const { usage } = await navigator.storage.estimate();
    return usage / (1024 * 1024);
}
