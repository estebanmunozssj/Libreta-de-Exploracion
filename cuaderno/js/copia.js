/* ===== COPIA DE SEGURIDAD =====
   Todo el cuaderno en un .json, fotos incluidas. Las que ya solo están
   en la nube van como dirección + miniatura. */

import * as guardado from './guardado.js';


// Blob (foto) → texto, y de vuelta
function blobATexto(blob) {
    return new Promise((resolver, rechazar) => {
        const lector = new FileReader();
        lector.onload = () => resolver(lector.result);
        lector.onerror = () => rechazar(lector.error);
        lector.readAsDataURL(blob);
    });
}

// Solo fotos metidas en el mismo archivo (data:image/…). Una copia
// alterada no puede hacer que la app pida cosas a otras páginas.
async function textoABlob(texto) {
    if (typeof texto !== 'string' || !/^data:image\/(jpeg|png|webp|gif);base64,/.test(texto)) {
        throw new Error('Foto dañada en la copia');
    }
    const respuesta = await fetch(texto);
    return respuesta.blob();
}

// Que cada cosa de la copia tenga la forma que espera el cuaderno
const ID_VALIDO = /^[\w-]{1,64}$/;

function esObjeto(cosa) {
    return cosa !== null && typeof cosa === 'object' && !Array.isArray(cosa);
}

function revisarCopia(copia) {
    if (!esObjeto(copia) || copia.cuaderno !== 'libreta-de-campo') {
        throw new Error('No es una copia del cuaderno');
    }
    ['salidas', 'hallazgos', 'fotos'].forEach((lista) => {
        if (!Array.isArray(copia[lista])) {
            throw new Error('Copia incompleta');
        }
        copia[lista].forEach((cada) => {
            if (!esObjeto(cada) || !ID_VALIDO.test(String(cada.id))) {
                throw new Error('Copia dañada');
            }
        });
    });
    copia.hallazgos.forEach((cada) => {
        if (!Array.isArray(cada.fotos)) {
            cada.fotos = [];
        }
        if (typeof cada.tipo !== 'string') {
            cada.tipo = 'curiosa';
        }
    });
    // Los caminos llegaron después: las copias viejas no los traen.
    // Cada punto tiene que ser [lat, lon, segundos] con números.
    if (!Array.isArray(copia.caminos)) {
        copia.caminos = [];
    }
    copia.caminos = copia.caminos.filter((cada) => esObjeto(cada)
        && ID_VALIDO.test(String(cada.id))
        && Array.isArray(cada.puntos)
        && cada.puntos.every((punto) => Array.isArray(punto) && punto.length === 3 && punto.every(Number.isFinite)));

    // La foto en la nube solo puede venir de una dirección segura
    copia.fotos.forEach((cada) => {
        if (cada.nube && !/^https:\/\//.test(String(cada.nube))) {
            delete cada.nube;
        }
    });
}


/* ===== GUARDAR ===== */

export async function guardarCopia() {
    const fotos = await guardado.todos('fotos');

    const copia = {
        cuaderno: 'libreta-de-campo',
        version: 1,
        hecha: new Date().toISOString(),
        salidas: await guardado.todos('salidas'),
        hallazgos: await guardado.todos('hallazgos'),
        caminos: await guardado.todos('caminos'),
        fotos: await Promise.all(fotos.map(async (foto) => ({
            ...foto,
            foto: foto.foto ? await blobATexto(foto.foto) : null,
            miniatura: await blobATexto(foto.miniatura)
        })))
    };

    const fecha = copia.hecha.slice(0, 10);
    const archivo = new File(
        [JSON.stringify(copia)],
        `cuaderno-copia-${fecha}.json`,
        { type: 'application/json' }
    );

    // Celular: menú de compartir. Computador: descarga normal.
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: 'Copia del cuaderno' });
        return;
    }

    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = archivo.name;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}


/* ===== RECUPERAR =====
   Devuelve cuántas salidas trajo. */

export async function recuperarCopia(archivo) {
    const copia = JSON.parse(await archivo.text());
    revisarCopia(copia);

    // Las fotos se convierten primero: si una viene dañada no queda
    // nada a medias guardado
    const fotos = await Promise.all(copia.fotos.map(async (foto) => ({
        ...foto,
        foto: foto.foto ? await textoABlob(foto.foto) : null,
        miniatura: await textoABlob(foto.miniatura)
    })));

    for (const salida of copia.salidas) {
        await guardado.guardar('salidas', salida);
    }
    for (const hallazgo of copia.hallazgos) {
        await guardado.guardar('hallazgos', hallazgo);
    }
    for (const foto of fotos) {
        await guardado.guardar('fotos', foto);
    }
    for (const camino of copia.caminos) {
        await guardado.guardar('caminos', camino);
    }

    return copia.salidas.length;
}
