/* ===== FOTOS =====
   Una foto del celular pesa 3 a 8 MB: se deja en 1600 px (unos 250 KB)
   y una miniatura de 720 px. Al pasar por el lienzo se pierden los datos
   ocultos (modelo del celular, GPS), que es justo lo que queremos. */

const LADO_FOTO = 1600;
const LADO_MINIATURA = 720;


// Si createImageBitmap falla (pasa con algunos HEIC), se usa <img>
export async function abrirImagen(archivo) {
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

// Nunca agranda
function aLienzo(imagen, ladoMaximo) {
    const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    const pincel = lienzo.getContext('2d');
    pincel.imageSmoothingQuality = 'high';
    pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return lienzo;
}

export function lienzoABlob(lienzo, tipo, calidad) {
    return new Promise((resolver) => lienzo.toBlob(resolver, tipo, calidad));
}

// El iPhone no sabe guardar WebP y devuelve PNG (pesadísimo): ahí va en JPG
async function comprimir(lienzo, calidad) {
    const webp = await lienzoABlob(lienzo, 'image/webp', calidad);
    if (webp && webp.type === 'image/webp') {
        return webp;
    }
    return lienzoABlob(lienzo, 'image/jpeg', calidad);
}


/* ===== LA FOTO GRANDE =====
   Al publicar, la grande se va a la nube (R2) y en el celular queda la
   miniatura. Con señal mala no se espera más de 4 segundos. */

export async function fotoGrande(registro) {
    if (registro.foto) {
        return registro.foto;
    }
    if (registro.nube) {
        try {
            const respuesta = await fetch(registro.nube, { signal: AbortSignal.timeout(4000) });
            if (respuesta.ok) {
                return await respuesta.blob();
            }
        } catch (error) {
        }
    }
    return registro.miniatura;
}


// { foto, miniatura, ancho, alto }
export async function reducirFoto(archivo) {
    const imagen = await abrirImagen(archivo);

    const lienzoFoto = aLienzo(imagen, LADO_FOTO);
    const lienzoMiniatura = aLienzo(imagen, LADO_MINIATURA);

    if (imagen.close) {
        imagen.close();
    }

    return {
        foto: await comprimir(lienzoFoto, 0.9),
        miniatura: await comprimir(lienzoMiniatura, 0.85),
        ancho: lienzoFoto.width,
        alto: lienzoFoto.height
    };
}

