/* ===== GUARDADO EN EL CELULAR =====
   Todo se guarda en IndexedDB, la "bodega" del navegador: aguanta
   fotos y funciona sin internet. Hay tres cajones:
   - salidas:   cada caminata
   - hallazgos: lo que me encontré (cada uno sabe de qué salida es)
   - fotos:     las fotos ya reducidas (cada una sabe de qué hallazgo es)
   Este archivo solo abre, lee, guarda y borra; no sabe de pantallas. */

const NOMBRE = 'libreta-cuaderno';
const VERSION = 1;

let conexion = null;


/* ===== ABRIR =====
   La primera vez crea los cajones. Después reusa la misma conexión. */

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
        };

        pedido.onsuccess = () => resolver(pedido.result);
        pedido.onerror = () => rechazar(pedido.error);
    });

    return conexion;
}

// Convierte un pedido de IndexedDB en una promesa (para usar await)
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
    return esperar((await cajon(nombre)).getAll());
}

// Ej.: todos los hallazgos de una salida
export async function buscar(nombre, indice, valor) {
    return esperar((await cajon(nombre)).index(indice).getAll(valor));
}


/* ===== GUARDAR Y BORRAR ===== */

export async function guardar(nombre, objeto) {
    objeto.actualizado = Date.now();
    await esperar((await cajon(nombre, 'readwrite')).put(objeto));
    return objeto;
}

export async function borrar(nombre, id) {
    return esperar((await cajon(nombre, 'readwrite')).delete(id));
}


/* ===== NÚMERO ÚNICO =====
   Cada salida, hallazgo y foto lleva uno: la hora + algo al azar. */

export function nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}


/* ===== QUE NO SE BORRE =====
   Le pide al navegador que no limpie estos datos cuando le falte espacio. */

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
