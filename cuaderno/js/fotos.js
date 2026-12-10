/* ===== REDUCIR FOTOS =====
   Una foto del celular pesa 3 a 8 MB. Aquí se achica a 1600 px
   del lado más largo (de sobra para el blog) y se hace una miniatura
   de 480 px para las listas. Al pasar por el lienzo se pierden los
   datos ocultos de la foto (modelo del celular, GPS), que es lo que queremos. */

const LADO_FOTO = 1600;
const LADO_MINIATURA = 480;


// Abre el archivo como imagen. Si el navegador no puede de la forma rápida,
// usa la forma de siempre (<img>).
async function abrirImagen(archivo) {
    if ('createImageBitmap' in window) {
        try {
            return await createImageBitmap(archivo);
        } catch (error) {
            // Sigue con la otra forma
        }
    }

    const direccion = URL.createObjectURL(archivo);
    const imagen = new Image();
    imagen.src = direccion;
    await imagen.decode();
    URL.revokeObjectURL(direccion);
    return imagen;
}

// Dibuja la imagen en un lienzo del tamaño pedido (sin agrandar nunca)
function aLienzo(imagen, ladoMaximo) {
    const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return lienzo;
}

function lienzoABlob(lienzo, tipo, calidad) {
    return new Promise((resolver) => lienzo.toBlob(resolver, tipo, calidad));
}

// WebP pesa menos. El iPhone no sabe guardar WebP y devuelve PNG
// (que pesa mucho): en ese caso se guarda en JPG.
async function comprimir(lienzo, calidad) {
    const webp = await lienzoABlob(lienzo, 'image/webp', calidad);
    if (webp && webp.type === 'image/webp') {
        return webp;
    }
    return lienzoABlob(lienzo, 'image/jpeg', calidad);
}


/* ===== LO QUE USA EL CUADERNO =====
   Devuelve { foto, miniatura, ancho, alto }. */

export async function reducirFoto(archivo) {
    const imagen = await abrirImagen(archivo);

    const lienzoFoto = aLienzo(imagen, LADO_FOTO);
    const lienzoMiniatura = aLienzo(imagen, LADO_MINIATURA);

    if (imagen.close) {
        imagen.close();
    }

    return {
        foto: await comprimir(lienzoFoto, 0.82),
        miniatura: await comprimir(lienzoMiniatura, 0.75),
        ancho: lienzoFoto.width,
        alto: lienzoFoto.height
    };
}
