/* ===== COPIA DE SEGURIDAD =====
   Todo el cuaderno en un solo archivo .json (las fotos van adentro
   como texto). Las fotos grandes que ya están solo en la nube (salidas
   publicadas) no van: la copia guarda su dirección y la miniatura. En el celular se abre el menú de compartir para
   guardarlo en Archivos, Drive o mandarlo por WhatsApp. */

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

async function textoABlob(texto) {
    const respuesta = await fetch(texto);
    return respuesta.blob();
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

    if (copia.cuaderno !== 'libreta-de-campo') {
        throw new Error('No es una copia del cuaderno');
    }

    for (const salida of copia.salidas) {
        await guardado.guardar('salidas', salida);
    }
    for (const hallazgo of copia.hallazgos) {
        await guardado.guardar('hallazgos', hallazgo);
    }
    for (const foto of copia.fotos) {
        await guardado.guardar('fotos', {
            ...foto,
            foto: foto.foto ? await textoABlob(foto.foto) : null,
            miniatura: await textoABlob(foto.miniatura)
        });
    }

    return copia.salidas.length;
}
