/* ===== REDUCIR FOTOS =====
   Una foto del celular pesa 3 a 8 MB. Aquí se achica a 1600 px
   del lado más largo (nítida a pantalla completa en el iPhone, unos
   250 KB en WebP) y se
   hace una miniatura de 720 px para las tarjetas. Al pasar por el lienzo se pierden los
   datos ocultos de la foto (modelo del celular, GPS), que es lo que queremos. */

const LADO_FOTO = 1600;
const LADO_MINIATURA = 720;
const LADO_DIBUJO = 1200;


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
    const pincel = lienzo.getContext('2d');
    pincel.imageSmoothingQuality = 'high';
    pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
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


/* ===== LA FOTO GRANDE =====
   Cuando una salida se publica, la foto grande queda en la nube (R2)
   y en el celular solo se deja la miniatura, para que el cuaderno no
   se llene (js/publicar.js). Esto trae la grande de donde esté; sin
   señal, sirve la miniatura. */

export async function fotoGrande(registro) {
    if (registro.foto) {
        return registro.foto;
    }
    if (registro.nube) {
        try {
            const respuesta = await fetch(registro.nube);
            if (respuesta.ok) {
                return await respuesta.blob();
            }
        } catch (error) {
            // Sin señal: sigue con la miniatura
        }
    }
    return registro.miniatura;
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
        foto: await comprimir(lienzoFoto, 0.9),
        miniatura: await comprimir(lienzoMiniatura, 0.85),
        ancho: lienzoFoto.width,
        alto: lienzoFoto.height
    };
}


/* ===== DIBUJO DE CAMPO =====
   Convierte la foto en un dibujo de libreta: trazo de lápiz (la foto
   en grises dividida por su negativo borroso, el truco clásico del
   "boceto") sobre papel crema, con un velo de acuarela tomado de los
   colores de la foto. Todo en el celular, sin internet. */

// Desenfoque rápido: promedio en caja, a lo ancho y a lo alto
function desenfocar(valores, ancho, alto, radio) {
    const temporal = new Float32Array(valores.length);
    const salida = new Float32Array(valores.length);
    const lado = radio * 2 + 1;

    for (let y = 0; y < alto; y += 1) {
        let suma = 0;
        for (let x = -radio; x <= radio; x += 1) {
            suma += valores[y * ancho + Math.min(ancho - 1, Math.max(0, x))];
        }
        for (let x = 0; x < ancho; x += 1) {
            temporal[y * ancho + x] = suma / lado;
            const sale = Math.max(0, x - radio);
            const entra = Math.min(ancho - 1, x + radio + 1);
            suma += valores[y * ancho + entra] - valores[y * ancho + sale];
        }
    }
    for (let x = 0; x < ancho; x += 1) {
        let suma = 0;
        for (let y = -radio; y <= radio; y += 1) {
            suma += temporal[Math.min(alto - 1, Math.max(0, y)) * ancho + x];
        }
        for (let y = 0; y < alto; y += 1) {
            salida[y * ancho + x] = suma / lado;
            const sale = Math.max(0, y - radio);
            const entra = Math.min(alto - 1, y + radio + 1);
            suma += temporal[entra * ancho + x] - temporal[sale * ancho + x];
        }
    }
    return salida;
}

export async function dibujoDeCampo(blob) {
    const imagen = await abrirImagen(blob);
    const lienzo = aLienzo(imagen, LADO_DIBUJO);
    if (imagen.close) {
        imagen.close();
    }

    const { width: ancho, height: alto } = lienzo;
    const pincel = lienzo.getContext('2d');
    const pixeles = pincel.getImageData(0, 0, ancho, alto);
    const datos = pixeles.data;
    const total = ancho * alto;

    // Grises y su negativo
    const grises = new Float32Array(total);
    const negativo = new Float32Array(total);
    for (let i = 0; i < total; i += 1) {
        const gris = datos[i * 4] * 0.3 + datos[i * 4 + 1] * 0.59 + datos[i * 4 + 2] * 0.11;
        grises[i] = gris;
        negativo[i] = 255 - gris;
    }

    // Un poquito de desenfoque antes quita el grano de la foto
    const grisesSuaves = desenfocar(grises, ancho, alto, Math.max(1, Math.round(ancho / 600)));
    const radio = Math.max(3, Math.round(ancho / 160));
    const negativoBorroso = desenfocar(negativo, ancho, alto, radio);

    // Colores suaves para la acuarela: la foto muy desenfocada
    const canales = [0, 1, 2].map((canal) => {
        const valores = new Float32Array(total);
        for (let i = 0; i < total; i += 1) {
            valores[i] = datos[i * 4 + canal];
        }
        return desenfocar(valores, ancho, alto, radio * 3);
    });

    // Papel crema y tinta café oscura
    const papel = [244, 236, 218];
    const tinta = [52, 40, 30];

    for (let i = 0; i < total; i += 1) {
        // Lápiz: 1 = papel limpio, 0 = trazo fuerte
        const lapiz = Math.min(1, grisesSuaves[i] / Math.max(1, 255 - negativoBorroso[i]));
        const trazo = Math.pow(lapiz, 2.2);

        // Acuarela: el color de la foto, aclarado y con menos saturación
        const r = canales[0][i];
        const g = canales[1][i];
        const b = canales[2][i];
        const medio = (r + g + b) / 3;
        const acuarela = [r, g, b].map((valor) => {
            const menosSaturado = medio + (valor - medio) * 0.8;
            return menosSaturado + (255 - menosSaturado) * 0.45;
        });

        // Los bordes se desvanecen en el papel, como un dibujo de libreta
        const x = (i % ancho) / ancho - 0.5;
        const y = Math.floor(i / ancho) / alto - 0.5;
        const distancia = Math.sqrt(x * x + y * y) / 0.7071;
        const borde = Math.min(1, Math.max(0, (distancia - 0.5) / 0.45));
        const desvanecer = borde * borde * (3 - 2 * borde);

        for (let canal = 0; canal < 3; canal += 1) {
            const fondo = (papel[canal] * acuarela[canal]) / 255;
            const dibujo = tinta[canal] + (fondo - tinta[canal]) * trazo;
            datos[i * 4 + canal] = dibujo + (papel[canal] - dibujo) * desvanecer;
        }
    }

    pincel.putImageData(pixeles, 0, 0);

    return {
        foto: await comprimir(lienzo, 0.88),
        miniatura: await comprimir(aLienzo(lienzo, LADO_MINIATURA), 0.85),
        ancho,
        alto
    };
}
