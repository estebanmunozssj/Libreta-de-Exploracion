/* ===== LÁMINAS PARA REDES =====
   Imágenes de 1080 × 1920 (historia de Instagram o estado de WhatsApp),
   en estilo noche o papel. Nunca llevan la ubicación.
   Arriba (250 px) y abajo (~300 px) los tapan los botones de Instagram:
   lo importante va en el medio. */

import { fotoGrande, abrirImagen, lienzoABlob } from './fotos.js';
import {
    datosDeColeccion, datosDeRuta, paraLetraJuego, portadaDe, horaEnMinutos, numeroLamina, sinTildes, primerasVeces
} from './especies.js';
import * as guardado from './guardado.js';
import { calcularLogros, nombreNivel } from './logros.js';
import { crear, abrirDialogo } from './avisos.js';

const ANCHO = 1080;
const ALTO = 1920;

const NOCHE = {
    fondo: '#08090A',
    tarjeta: '#101214',
    linea: '#2C322A',
    texto: '#F2F4EC',
    suave: '#9BA39A',
    lima: '#B4FF00',
    cereza: '#E0103A',
    oro: '#FFC21A'
};

const PAPEL = {
    fondo: '#F4ECDA',
    tinta: '#34281E',
    suave: '#7A6A58',
    renglon: 'rgb(70 100 150 / 0.13)',
    margen: 'rgb(200 50 50 / 0.28)',
    cinta: 'rgb(255 226 140 / 0.75)'
};

// Color de cada tipo: [noche, papel]
const TIPOS = {
    planta: { nombre: 'Planta', noche: NOCHE.lima, papel: '#3F7D20' },
    animal: { nombre: 'Animal', noche: NOCHE.cereza, papel: '#B0102F' },
    lugar: { nombre: 'Lugar', noche: NOCHE.texto, papel: '#34281E' },
    curiosa: { nombre: 'Misterio', noche: NOCHE.oro, papel: '#A06A00' }
};

const NIVELES = {
    bronce: '#D08A4A',
    plata: '#C9D3DC',
    oro: '#FFC21A',
    secreto: '#FFC21A'
};

const LETRA_TITULO = '"Big Shoulders Display", "Arial Narrow", sans-serif';
const LETRA_JUEGO = '"Press Start 2P", monospace';
const LETRA_TEXTO = 'Inter, system-ui, -apple-system, sans-serif';
const LETRA_EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

// El usuario de Instagram va en el pie de todas las láminas ('' = sin usuario)
const USUARIO = '';
const MARCA = USUARIO ? `@${USUARIO}` : 'Monte Adentro';
const LUGAR = 'Yotoco';


/* ===== AYUDANTES DE DIBUJO ===== */

let letras = null;

function cargarLetras() {
    letras = letras || Promise.all([
        `900 100px ${LETRA_TITULO}`,
        `20px ${LETRA_JUEGO}`,
        `400 40px ${LETRA_TEXTO}`,
        `600 40px ${LETRA_TEXTO}`
    ].map((letra) => document.fonts.load(letra).catch(() => null)));
    return letras;
}

function nuevoLienzo() {
    const lienzo = document.createElement('canvas');
    lienzo.width = ANCHO;
    lienzo.height = ALTO;
    const pincel = lienzo.getContext('2d');
    pincel.textBaseline = 'alphabetic';
    return { lienzo, pincel };
}

function redondeado(pincel, x, y, ancho, alto, radio) {
    pincel.beginPath();
    pincel.roundRect(x, y, ancho, alto, radio);
}

// Números "al azar" que salen siempre iguales (el grano del papel no cambia)
function azar(semilla) {
    let valor = semilla;
    return () => {
        valor = (valor * 16807) % 2147483647;
        return valor / 2147483647;
    };
}

// Escribe en la letra de juego (sin tildes: esa letra no las tiene en mayúscula)
function juego(pincel, texto, x, y, tamano, color, alineado = 'left') {
    pincel.font = `${tamano}px ${LETRA_JUEGO}`;
    pincel.fillStyle = color;
    pincel.textAlign = alineado;
    pincel.fillText(paraLetraJuego(texto), x, y);
}

// Título grande; se achica hasta caber en el ancho
function titulo(pincel, texto, x, y, tamano, color, anchoMaximo, alineado = 'left') {
    let medida = tamano;
    pincel.textAlign = alineado;
    pincel.fillStyle = color;
    do {
        pincel.font = `900 ${medida}px ${LETRA_TITULO}`;
        medida -= 4;
    } while (pincel.measureText(texto.toUpperCase()).width > anchoMaximo && medida > 40);
    pincel.fillText(texto.toUpperCase(), x, y);
}

// Parte un texto en renglones; el último termina en "…" si no cabe
function renglones(pincel, texto, anchoMaximo, maximo) {
    const palabras = (texto || '').split(/\s+/).filter(Boolean);
    const lineas = [];
    let linea = '';
    palabras.forEach((palabra) => {
        const prueba = linea ? `${linea} ${palabra}` : palabra;
        if (pincel.measureText(prueba).width > anchoMaximo && linea) {
            lineas.push(linea);
            linea = palabra;
        } else {
            linea = prueba;
        }
    });
    if (linea) {
        lineas.push(linea);
    }
    if (lineas.length > maximo) {
        const cortadas = lineas.slice(0, maximo);
        let ultima = cortadas[maximo - 1];
        while (pincel.measureText(`${ultima}…`).width > anchoMaximo && ultima.includes(' ')) {
            ultima = ultima.slice(0, ultima.lastIndexOf(' '));
        }
        cortadas[maximo - 1] = `${ultima}…`;
        return cortadas;
    }
    return lineas;
}

function parrafo(pincel, texto, x, y, { tamano, color, ancho, maximo, interlineado = 1.35, peso = 400, estilo = '' }) {
    pincel.font = `${estilo} ${peso} ${tamano}px ${LETRA_TEXTO}`.trim();
    pincel.fillStyle = color;
    pincel.textAlign = 'left';
    const lineas = renglones(pincel, texto, ancho, maximo);
    lineas.forEach((linea, posicion) => {
        pincel.fillText(linea, x, y + posicion * tamano * interlineado);
    });
    return lineas.length * tamano * interlineado;
}

// Una sola línea de texto normal que se achica (y si no, se corta con "…") para caber
function lineaQueQuepa(pincel, texto, x, y, { tamano, minimo = 24, peso = 400, color, ancho }) {
    let medida = tamano;
    pincel.textAlign = 'left';
    pincel.fillStyle = color;
    pincel.font = `${peso} ${medida}px ${LETRA_TEXTO}`;
    while (pincel.measureText(texto).width > ancho && medida > minimo) {
        medida -= 2;
        pincel.font = `${peso} ${medida}px ${LETRA_TEXTO}`;
    }
    let linea = texto;
    while (pincel.measureText(linea).width > ancho && linea.length > 1) {
        linea = `${linea.slice(0, -2)}…`;
    }
    pincel.fillText(linea, x, y);
}

// Pone la imagen cubriendo el recuadro (recorta lo que sobra, como una foto de perfil)
function fotoCubriendo(pincel, imagen, x, y, ancho, alto, radio) {
    const escala = Math.max(ancho / imagen.width, alto / imagen.height);
    const anchoFoto = imagen.width * escala;
    const altoFoto = imagen.height * escala;
    pincel.save();
    redondeado(pincel, x, y, ancho, alto, radio);
    pincel.clip();
    pincel.drawImage(imagen, x + (ancho - anchoFoto) / 2, y + (alto - altoFoto) / 2, anchoFoto, altoFoto);
    pincel.restore();
}

// Sin foto: un recuadro con el ícono del tipo
function sinFoto(pincel, x, y, ancho, alto, radio, colorFondo, colorTexto) {
    redondeado(pincel, x, y, ancho, alto, radio);
    pincel.fillStyle = colorFondo;
    pincel.fill();
    juego(pincel, '?', x + ancho / 2, y + alto / 2 + 40, 120, colorTexto, 'center');
}

// Mientras la ventana está abierta, cada foto se abre una sola vez
// (cambiar de estilo no la vuelve a bajar ni a abrir)
const imagenesAbiertas = new Map();

function imagenDe(registro) {
    if (!registro) {
        return null;
    }
    if (!imagenesAbiertas.has(registro.id)) {
        imagenesAbiertas.set(registro.id, fotoGrande(registro).then(abrirImagen).catch(() => null));
    }
    return imagenesAbiertas.get(registro.id);
}

// Para el álbum basta la miniatura, abierta chiquita (son muchas)
function miniaturaDe(registro, lado) {
    if (!registro) {
        return null;
    }
    const llave = `chica:${registro.id}`;
    if (!imagenesAbiertas.has(llave)) {
        imagenesAbiertas.set(llave, createImageBitmap(registro.miniatura, { resizeWidth: lado, resizeQuality: 'medium' }).catch(() => null));
    }
    return imagenesAbiertas.get(llave);
}

function cerrarImagenes() {
    imagenesAbiertas.forEach(async (abriendo) => (await abriendo)?.close?.());
    imagenesAbiertas.clear();
}

function emoji(pincel, texto, x, y, tamano) {
    pincel.font = `${tamano}px ${LETRA_EMOJI}`;
    pincel.textAlign = 'center';
    pincel.textBaseline = 'middle';
    pincel.fillText(texto, x, y);
    pincel.textBaseline = 'alphabetic';
}

function fechaDe(tiempo) {
    return new Date(tiempo).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

function fechaCorta(tiempo) {
    return new Date(tiempo).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace(/\./g, '');
}

// "07:05" → "7:05 a. m." sin que se parta en dos renglones
function horaBonita(hora) {
    const minutos = horaEnMinutos(hora);
    if (minutos === null) {
        return '';
    }
    return new Date(2000, 0, 1, Math.floor(minutos / 60), minutos % 60)
        .toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
        .replace(/\s/g, '\u00a0');
}


/* ===== FONDOS ===== */

function fondoNoche(pincel, acento) {
    pincel.fillStyle = NOCHE.fondo;
    pincel.fillRect(0, 0, ANCHO, ALTO);

    // Resplandor rojo arriba (como el cuaderno) y del color del tipo abajo
    const arriba = pincel.createRadialGradient(150, 120, 0, 150, 120, 1100);
    arriba.addColorStop(0, 'rgb(224 16 58 / 0.42)');
    arriba.addColorStop(1, 'rgb(224 16 58 / 0)');
    pincel.fillStyle = arriba;
    pincel.fillRect(0, 0, ANCHO, ALTO);

    pincel.save();
    pincel.globalAlpha = 0.16;
    const abajo = pincel.createRadialGradient(ANCHO, ALTO, 0, ANCHO, ALTO, 1000);
    abajo.addColorStop(0, acento);
    abajo.addColorStop(1, 'transparent');
    pincel.fillStyle = abajo;
    pincel.fillRect(0, 0, ANCHO, ALTO);
    pincel.restore();

    // Puntitos de cuadrícula
    pincel.fillStyle = 'rgb(255 255 255 / 0.07)';
    for (let y = 24; y < ALTO; y += 40) {
        for (let x = 24; x < ANCHO; x += 40) {
            pincel.fillRect(x, y, 3, 3);
        }
    }
}

function fondoPapel(pincel) {
    pincel.fillStyle = PAPEL.fondo;
    pincel.fillRect(0, 0, ANCHO, ALTO);

    // Grano del papel
    const siguiente = azar(7);
    for (let i = 0; i < 2600; i += 1) {
        pincel.fillStyle = siguiente() > 0.5 ? 'rgb(120 90 50 / 0.06)' : 'rgb(255 255 255 / 0.25)';
        pincel.fillRect(siguiente() * ANCHO, siguiente() * ALTO, 2, 2);
    }

    // Renglones y margen de libreta
    pincel.strokeStyle = PAPEL.renglon;
    pincel.lineWidth = 2;
    for (let y = 160; y < ALTO; y += 64) {
        pincel.beginPath();
        pincel.moveTo(0, y);
        pincel.lineTo(ANCHO, y);
        pincel.stroke();
    }
    pincel.strokeStyle = PAPEL.margen;
    pincel.beginPath();
    pincel.moveTo(110, 0);
    pincel.lineTo(110, ALTO);
    pincel.stroke();
}

// Un pedazo de cinta pegante
function cinta(pincel, x, y, angulo) {
    pincel.save();
    pincel.translate(x, y);
    pincel.rotate(angulo);
    pincel.fillStyle = PAPEL.cinta;
    pincel.fillRect(-90, -26, 180, 52);
    pincel.restore();
}

// Sello redondo inclinado (estilo papel)
function sello(pincel, x, y, radio, color, grande, chico, abajo) {
    pincel.save();
    pincel.translate(x, y);
    pincel.rotate(0.22);
    pincel.globalAlpha = 0.88;
    pincel.strokeStyle = color;
    pincel.lineWidth = 7;
    pincel.beginPath();
    pincel.arc(0, 0, radio, 0, Math.PI * 2);
    pincel.stroke();
    pincel.lineWidth = 3;
    pincel.beginPath();
    pincel.arc(0, 0, radio - 16, 0, Math.PI * 2);
    pincel.stroke();
    titulo(pincel, grande, 0, 22, 78, color, radio * 1.6, 'center');
    if (chico) {
        juego(pincel, chico, 0, -radio * 0.42, 18, color, 'center');
        juego(pincel, abajo || '', 0, radio * 0.6, 16, color, 'center');
    }
    pincel.restore();
}

// Calcomanía redonda (estilo noche): "NUEVA ESPECIE"
function calcomania(pincel, x, y, radio, color, arriba, abajo) {
    pincel.save();
    pincel.translate(x, y);
    pincel.rotate(0.2);
    pincel.fillStyle = NOCHE.fondo;
    pincel.beginPath();
    pincel.arc(8, 10, radio, 0, Math.PI * 2);
    pincel.fill();
    pincel.fillStyle = color;
    pincel.beginPath();
    pincel.arc(0, 0, radio, 0, Math.PI * 2);
    pincel.fill();
    juego(pincel, arriba, 0, 2, 28, NOCHE.fondo, 'center');
    juego(pincel, abajo, 0, 40, 16, NOCHE.fondo, 'center');
    pincel.restore();
}

// Pie de todas las láminas: el rango y la marca
function pie(pincel, estilo, resultado, extra) {
    const colorFuerte = estilo === 'papel' ? PAPEL.tinta : NOCHE.oro;
    const colorSuave = estilo === 'papel' ? PAPEL.suave : NOCHE.suave;
    // La ★ va en letra normal: la letra de juego no la tiene
    const rango = paraLetraJuego(`${resultado.rango.nombre} · ${resultado.estrellas}`);
    pincel.font = `22px ${LETRA_JUEGO}`;
    const anchoRango = pincel.measureText(rango).width;
    pincel.font = `600 34px ${LETRA_TEXTO}`;
    pincel.fillStyle = colorFuerte;
    pincel.textAlign = 'center';
    pincel.fillText('★', ANCHO / 2 - anchoRango / 2 - 10, 1650);
    juego(pincel, rango, ANCHO / 2 + 20, 1648, 22, colorFuerte, 'center');
    pincel.font = `400 30px ${LETRA_TEXTO}`;
    pincel.fillStyle = colorSuave;
    pincel.textAlign = 'center';
    pincel.fillText(extra ? `${MARCA} · ${extra}` : MARCA, ANCHO / 2, 1700);
}

function aBlob(lienzo) {
    return lienzoABlob(lienzo, 'image/jpeg', 0.92);
}


/* ===== 1. LÁMINA DE UN REGISTRO ===== */

async function datosDeRegistro(hallazgo) {
    const [imagen, coleccion, resultado] = await Promise.all([
        portadaDe(hallazgo).then(imagenDe),
        datosDeColeccion(hallazgo),
        calcularLogros()
    ]);
    return {
        imagen,
        coleccion,
        resultado,
        tipo: TIPOS[hallazgo.tipo] || TIPOS.curiosa,
        nombre: hallazgo.nombre || '¿Qué será?',
        cientifico: hallazgo.cientifico || '',
        dato: hallazgo.ficha?.datoCurioso || hallazgo.dato || ''
    };
}

function textoVeces(veces) {
    return veces <= 1 ? 'Primera vez' : `${veces} veces`;
}

function registroNoche(pincel, hallazgo, datos) {
    const color = datos.tipo.noche;
    fondoNoche(pincel, color);

    const numero = datos.coleccion.numero ? numeroLamina(datos.coleccion.numero) : '';
    juego(pincel, `// ${MARCA}`, 110, 220, 24, NOCHE.lima);
    juego(pincel, numero, 970, 220, 24, NOCHE.texto, 'right');

    // La carta, con su canto del color del tipo
    const x = 110;
    const y = 260;
    const ancho = 860;
    const alto = 1130;
    redondeado(pincel, x + 20, y + 20, ancho, alto, 34);
    pincel.fillStyle = color;
    pincel.fill();
    redondeado(pincel, x, y, ancho, alto, 34);
    pincel.fillStyle = NOCHE.tarjeta;
    pincel.fill();
    pincel.lineWidth = 6;
    pincel.strokeStyle = color;
    pincel.stroke();

    if (datos.imagen) {
        fotoCubriendo(pincel, datos.imagen, x + 30, y + 30, ancho - 60, 710, 20);
    } else {
        sinFoto(pincel, x + 30, y + 30, ancho - 60, 710, 20, '#1B1F22', color);
    }

    // Etiqueta del tipo sobre la foto
    pincel.font = `26px ${LETRA_JUEGO}`;
    const etiqueta = paraLetraJuego(datos.tipo.nombre);
    const anchoEtiqueta = pincel.measureText(etiqueta).width + 48;
    redondeado(pincel, x + 54, y + 656, anchoEtiqueta, 62, 31);
    pincel.fillStyle = color;
    pincel.fill();
    juego(pincel, etiqueta, x + 78, y + 700, 26, NOCHE.fondo);

    if (datos.coleccion.primera) {
        calcomania(pincel, x + ancho - 70, y + 70, 100, NOCHE.oro, 'NUEVA', 'ESPECIE');
    }

    // Nombre y nombre científico
    titulo(pincel, datos.nombre, x + 50, y + 860, 130, NOCHE.texto, ancho - 100);
    if (datos.cientifico) {
        pincel.font = `italic 400 40px ${LETRA_TEXTO}`;
        pincel.fillStyle = NOCHE.suave;
        pincel.textAlign = 'left';
        pincel.fillText(datos.cientifico, x + 52, y + 916);
    }

    // Tres datos: vista, fecha, hora
    pincel.strokeStyle = NOCHE.linea;
    pincel.lineWidth = 3;
    pincel.setLineDash([12, 12]);
    pincel.beginPath();
    pincel.moveTo(x + 50, y + 956);
    pincel.lineTo(x + ancho - 50, y + 956);
    pincel.stroke();
    pincel.setLineDash([]);

    const columnas = [
        ['Vista', textoVeces(datos.coleccion.veces)],
        ['Fecha', fechaCorta(hallazgo.creado)],
        ['Hora', horaBonita(hallazgo.hora)]
    ];
    columnas.forEach(([rotulo, valor], posicion) => {
        const columnaX = x + 50 + posicion * 270;
        juego(pincel, rotulo, columnaX, y + 1014, 18, NOCHE.suave);
        titulo(pincel, valor || '—', columnaX, y + 1082, 58, posicion === 0 ? color : NOCHE.texto, 250);
    });

    // El dato curioso, entre la carta y el pie
    if (datos.dato) {
        juego(pincel, 'Dato curioso', 110, 1480, 18, NOCHE.lima);
        parrafo(pincel, datos.dato, 110, 1526, { tamano: 30, color: NOCHE.texto, ancho: 860, maximo: 2, interlineado: 1.3 });
    }
    pie(pincel, 'noche', datos.resultado, datos.coleccion.total ? `${datos.coleccion.total} especies en mi libro` : '');
}

function registroPapel(pincel, hallazgo, datos) {
    fondoPapel(pincel);
    const color = datos.tipo.papel;

    titulo(pincel, 'Cuaderno de campo', 150, 250, 70, PAPEL.tinta, 600);
    pincel.font = `600 32px ${LETRA_TEXTO}`;
    pincel.fillStyle = PAPEL.suave;
    pincel.textAlign = 'left';
    const cuando = [fechaDe(hallazgo.creado), horaBonita(hallazgo.hora)].filter(Boolean).join(' · ');
    pincel.fillText(cuando, 152, 302);

    // La foto como polaroid pegada con cinta
    pincel.save();
    pincel.translate(540, 820);
    pincel.rotate(-0.035);
    pincel.shadowColor = 'rgb(60 40 20 / 0.28)';
    pincel.shadowBlur = 30;
    pincel.shadowOffsetY = 14;
    pincel.fillStyle = '#FFFDF7';
    pincel.fillRect(-380, -440, 760, 900);
    pincel.shadowColor = 'transparent';
    if (datos.imagen) {
        fotoCubriendo(pincel, datos.imagen, -350, -410, 700, 700, 4);
    } else {
        sinFoto(pincel, -350, -410, 700, 700, 4, '#E6DCC6', color);
    }
    titulo(pincel, datos.nombre, -350, 390, 92, PAPEL.tinta, 700);
    pincel.restore();
    cinta(pincel, 230, 400, -0.5);
    cinta(pincel, 860, 410, 0.45);

    const numero = datos.coleccion.numero ? numeroLamina(datos.coleccion.numero) : '?';
    sello(pincel, 880, 245, 112, color, numero, datos.coleccion.primera ? 'NUEVA' : datos.tipo.nombre, String(new Date(hallazgo.creado).getFullYear()));

    if (datos.cientifico) {
        pincel.font = `italic 400 44px ${LETRA_TEXTO}`;
        pincel.fillStyle = PAPEL.tinta;
        pincel.textAlign = 'left';
        pincel.fillText(datos.cientifico, 152, 1352);
    }
    juego(pincel, `${datos.tipo.nombre} · ${textoVeces(datos.coleccion.veces)}`, 152, datos.cientifico ? 1412 : 1352, 20, color);

    if (datos.dato) {
        parrafo(pincel, datos.dato, 152, 1490, { tamano: 32, color: PAPEL.suave, ancho: 820, maximo: 3 });
    }
    pie(pincel, 'papel', datos.resultado, datos.coleccion.total ? `${datos.coleccion.total} especies en mi libro` : '');
}

export async function laminaRegistro(hallazgo, estilo = 'noche') {
    const [datos] = await Promise.all([datosDeRegistro(hallazgo), cargarLetras()]);
    const { lienzo, pincel } = nuevoLienzo();

    if (estilo === 'papel') {
        registroPapel(pincel, hallazgo, datos);
    } else {
        registroNoche(pincel, hallazgo, datos);
    }
    return aBlob(lienzo);
}


/* ===== 2. LÁMINA DE UNA MEDALLA ===== */

// Rayos de sol detrás de la medalla, que se apagan hacia afuera
function rayos(pincel, x, y, color, fondo, fuerza) {
    pincel.save();
    pincel.globalAlpha = fuerza;
    pincel.translate(x, y);
    pincel.fillStyle = color;
    const total = 24;
    for (let i = 0; i < total; i += 2) {
        pincel.save();
        pincel.rotate((Math.PI * 2 * i) / total);
        pincel.beginPath();
        pincel.moveTo(0, 0);
        pincel.lineTo(-70, -950);
        pincel.lineTo(70, -950);
        pincel.closePath();
        pincel.fill();
        pincel.restore();
    }
    pincel.restore();

    const velo = pincel.createRadialGradient(x, y, 260, x, y, 900);
    velo.addColorStop(0, `${fondo}00`);
    velo.addColorStop(1, fondo);
    pincel.fillStyle = velo;
    pincel.fillRect(0, 0, ANCHO, ALTO);
}

function medallaDibujo(pincel, x, y, colorNivel, icono, oscuro) {
    // Las cintas que cuelgan
    pincel.fillStyle = oscuro ? NOCHE.cereza : '#B0102F';
    pincel.beginPath();
    pincel.moveTo(x - 150, y + 120);
    pincel.lineTo(x - 40, y + 120);
    pincel.lineTo(x - 60, y + 470);
    pincel.lineTo(x - 110, y + 420);
    pincel.lineTo(x - 170, y + 470);
    pincel.closePath();
    pincel.fill();
    pincel.fillStyle = oscuro ? NOCHE.lima : '#3F7D20';
    pincel.beginPath();
    pincel.moveTo(x + 40, y + 120);
    pincel.lineTo(x + 150, y + 120);
    pincel.lineTo(x + 170, y + 470);
    pincel.lineTo(x + 110, y + 420);
    pincel.lineTo(x + 60, y + 470);
    pincel.closePath();
    pincel.fill();

    // El disco
    pincel.save();
    pincel.shadowColor = colorNivel;
    pincel.shadowBlur = oscuro ? 80 : 0;
    pincel.fillStyle = oscuro ? NOCHE.tarjeta : '#FFFDF7';
    pincel.beginPath();
    pincel.arc(x, y, 250, 0, Math.PI * 2);
    pincel.fill();
    pincel.restore();
    pincel.lineWidth = 26;
    pincel.strokeStyle = colorNivel;
    pincel.beginPath();
    pincel.arc(x, y, 237, 0, Math.PI * 2);
    pincel.stroke();
    pincel.lineWidth = 4;
    pincel.beginPath();
    pincel.arc(x, y, 200, 0, Math.PI * 2);
    pincel.stroke();
    emoji(pincel, icono, x, y + 10, 210);
}

export async function laminaMedalla(logro, nivel, estilo = 'noche') {
    const [resultado] = await Promise.all([calcularLogros(), cargarLetras()]);
    const { lienzo, pincel } = nuevoLienzo();
    const nombre = nombreNivel(logro, nivel);
    const colorNivel = NIVELES[nombre] || NOCHE.oro;
    const oscuro = estilo !== 'papel';
    const tinta = oscuro ? NOCHE.texto : PAPEL.tinta;
    const suave = oscuro ? NOCHE.suave : PAPEL.suave;

    if (oscuro) {
        fondoNoche(pincel, colorNivel);
        rayos(pincel, 540, 760, colorNivel, NOCHE.fondo, 0.16);
    } else {
        fondoPapel(pincel);
        rayos(pincel, 540, 760, colorNivel, PAPEL.fondo, 0.22);
    }

    juego(pincel, logro.secreto ? '// Medalla secreta' : '// Medalla nueva', 540, 330, 26, oscuro ? NOCHE.oro : PAPEL.tinta, 'center');
    medallaDibujo(pincel, 540, 760, colorNivel, logro.icono, oscuro);

    juego(pincel, logro.secreto ? 'Secreta' : `De ${nombre}`, 540, 1330, 30, colorNivel === NIVELES.plata && !oscuro ? PAPEL.suave : colorNivel, 'center');
    titulo(pincel, logro.nombre, 540, 1460, 150, tinta, 900, 'center');

    const meta = logro.metas[nivel - 1];
    pincel.font = `400 40px ${LETRA_TEXTO}`;
    pincel.fillStyle = suave;
    pincel.textAlign = 'center';
    pincel.fillText(logro.secreto ? logro.que : `${logro.que}: ${meta}`, 540, 1530);

    pie(pincel, estilo, resultado);
    return aBlob(lienzo);
}


/* ===== 3. LÁMINA DE UNA RUTA ===== */

function duracion(desde, hasta) {
    const salio = horaEnMinutos(desde);
    const llego = horaEnMinutos(hasta);
    if (salio === null || llego === null) {
        return '';
    }
    let minutos = llego - salio;
    if (minutos < 0) {
        minutos += 24 * 60;
    }
    const horas = Math.floor(minutos / 60);
    return horas ? `${horas} h ${String(minutos % 60).padStart(2, '0')}` : `${minutos} min`;
}

// Hasta cuatro fotos en mosaico
function mosaico(pincel, imagenes, x, y, ancho, alto, radio, fondo, color) {
    const hueco = 14;
    const cajas = {
        0: [],
        1: [[0, 0, 1, 1]],
        2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
        3: [[0, 0, 0.6, 1], [0.6, 0, 0.4, 0.5], [0.6, 0.5, 0.4, 0.5]],
        4: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]]
    }[imagenes.length];

    if (!cajas.length) {
        sinFoto(pincel, x, y, ancho, alto, radio, fondo, color);
        return;
    }
    cajas.forEach(([cx, cy, cw, ch], posicion) => {
        const izquierda = x + cx * ancho + (cx > 0 ? hueco / 2 : 0);
        const arriba = y + cy * alto + (cy > 0 ? hueco / 2 : 0);
        const anchoCaja = cw * ancho - (cw < 1 ? hueco / 2 : 0);
        const altoCaja = ch * alto - (ch < 1 ? hueco / 2 : 0);
        fotoCubriendo(pincel, imagenes[posicion], izquierda, arriba, anchoCaja, altoCaja, radio);
    });
}

export async function laminaRuta(salida, estilo = 'noche') {
    const [resultado, ruta] = await Promise.all([calcularLogros(), datosDeRuta(salida), cargarLetras()]);
    const deLaRuta = ruta.deLaRuta.sort((a, b) => a.creado - b.creado);
    const nuevas = ruta.nuevas.length;

    // Primero las fotos de especies nuevas
    const conFoto = deLaRuta
        .filter((cada) => cada.fotos.length)
        .sort((a, b) => ruta.nuevas.includes(b) - ruta.nuevas.includes(a))
        .slice(0, 4);
    const imagenes = (await Promise.all(conFoto.map((cada) => portadaDe(cada).then(imagenDe)))).filter(Boolean);

    const { lienzo, pincel } = nuevoLienzo();
    const oscuro = estilo !== 'papel';
    const tinta = oscuro ? NOCHE.texto : PAPEL.tinta;
    const suave = oscuro ? NOCHE.suave : PAPEL.suave;
    const acento = oscuro ? NOCHE.lima : '#3F7D20';

    if (oscuro) {
        fondoNoche(pincel, NOCHE.lima);
    } else {
        fondoPapel(pincel);
    }

    juego(pincel, `// Ruta ${salida.numero || ''}`.trim(), 110, 290, 24, acento);
    titulo(pincel, salida.nombre || 'Mi ruta', 108, 420, 140, tinta, 864);
    const fecha = salida.fecha ? fechaDe(new Date(`${salida.fecha}T12:00`).getTime()) : '';
    const tramo = [salida.nombrePartida, salida.nombreDestino].filter(Boolean).join(' → ');
    lineaQueQuepa(pincel, [fecha, tramo].filter(Boolean).join(' · '), 110, 478, { tamano: 34, peso: 600, color: suave, ancho: 860 });

    if (oscuro) {
        mosaico(pincel, imagenes, 110, 540, 860, 690, 22, '#1B1F22', NOCHE.lima);
    } else {
        pincel.save();
        pincel.shadowColor = 'rgb(60 40 20 / 0.25)';
        pincel.shadowBlur = 24;
        pincel.shadowOffsetY = 10;
        pincel.fillStyle = '#FFFDF7';
        pincel.fillRect(96, 526, 888, 718);
        pincel.restore();
        mosaico(pincel, imagenes, 110, 540, 860, 690, 2, '#E6DCC6', acento);
        cinta(pincel, 940, 545, 0.55);
        cinta(pincel, 140, 1235, 0.55);
    }

    // Los números de la ruta
    const clima = salida.clima && Number.isFinite(salida.clima.temperatura)
        ? `${Math.round(salida.clima.temperatura)}°` : '';
    const cifras = [
        ['Registros', String(deLaRuta.length)],
        ['Especies nuevas', String(nuevas)],
        ['Caminando', duracion(salida.horaSalida, salida.horaRegreso) || '—'],
        [salida.clima?.descripcion || 'Clima', clima || '—']
    ];
    cifras.forEach(([rotulo, valor], posicion) => {
        const columnaX = 110 + (posicion % 2) * 450;
        const filaY = 1350 + Math.floor(posicion / 2) * 145;
        titulo(pincel, valor, columnaX, filaY, 96, posicion === 1 && nuevas ? (oscuro ? NOCHE.oro : '#A06A00') : tinta, 420);
        juego(pincel, rotulo, columnaX + 2, filaY + 40, 18, suave);
    });

    pie(pincel, estilo, resultado);
    return aBlob(lienzo);
}


/* ===== 4. LÁMINA DE LA SEMANA ===== */

export async function laminaSemana(datos, estilo = 'noche') {
    const [resultado] = await Promise.all([calcularLogros(), cargarLetras()]);
    const { lienzo, pincel } = nuevoLienzo();
    const oscuro = estilo !== 'papel';
    const tinta = oscuro ? NOCHE.texto : PAPEL.tinta;
    const suave = oscuro ? NOCHE.suave : PAPEL.suave;
    const hecho = oscuro ? NOCHE.lima : '#3F7D20';

    if (oscuro) {
        fondoNoche(pincel, NOCHE.oro);
    } else {
        fondoPapel(pincel);
    }

    juego(pincel, '// Misiones de la semana', 110, 280, 24, oscuro ? NOCHE.oro : PAPEL.tinta);
    titulo(pincel, `${datos.cumplidas} de 3`, 106, 540, 240, tinta, 860);
    pincel.font = `600 40px ${LETRA_TEXTO}`;
    pincel.fillStyle = suave;
    pincel.textAlign = 'left';
    pincel.fillText(datos.cumplidas === 3 ? '¡Semana redonda!' : 'misiones cumplidas', 112, 604);

    datos.misiones.forEach((mision, posicion) => {
        const y = 680 + posicion * 245;
        redondeado(pincel, 110, y, 860, 220, 26);
        pincel.fillStyle = oscuro ? NOCHE.tarjeta : 'rgb(255 253 247 / 0.85)';
        pincel.fill();
        pincel.lineWidth = 5;
        pincel.strokeStyle = mision.cumplida ? hecho : (oscuro ? NOCHE.linea : 'rgb(52 40 30 / 0.25)');
        pincel.stroke();

        emoji(pincel, mision.icono, 205, y + 110, 80);
        parrafo(pincel, mision.texto, 290, y + 82, { tamano: 38, color: tinta, ancho: 520, maximo: 2, peso: 600, interlineado: 1.25 });
        juego(pincel, mision.cumplida ? 'Lista' : `${mision.valor} / ${mision.meta}`, 290, y + 186, 20, mision.cumplida ? hecho : suave);
        if (mision.cumplida) {
            pincel.fillStyle = hecho;
            pincel.beginPath();
            pincel.arc(900, y + 110, 42, 0, Math.PI * 2);
            pincel.fill();
            pincel.strokeStyle = oscuro ? NOCHE.fondo : '#FFFDF7';
            pincel.lineWidth = 10;
            pincel.lineCap = 'round';
            pincel.beginPath();
            pincel.moveTo(880, y + 111);
            pincel.lineTo(896, y + 127);
            pincel.lineTo(922, y + 95);
            pincel.stroke();
        }
    });

    if (datos.racha > 1) {
        juego(pincel, `Racha: ${datos.racha} semanas seguidas`, 540, 1520, 22, oscuro ? NOCHE.oro : '#A06A00', 'center');
    }
    pie(pincel, estilo, resultado);
    return aBlob(lienzo);
}


/* ===== 5. ¿QUÉ SERÁ? =====
   La foto sin nombre, para la encuesta de la historia. La respuesta
   es la lámina normal del registro. */

function signo(pincel, x, y, radio, fondo, color) {
    pincel.save();
    pincel.translate(x, y);
    pincel.rotate(-0.16);
    pincel.fillStyle = 'rgb(0 0 0 / 0.35)';
    pincel.beginPath();
    pincel.arc(10, 12, radio, 0, Math.PI * 2);
    pincel.fill();
    pincel.fillStyle = fondo;
    pincel.beginPath();
    pincel.arc(0, 0, radio, 0, Math.PI * 2);
    pincel.fill();
    titulo(pincel, '?', 0, radio * 0.52, radio * 1.5, color, radio * 2, 'center');
    pincel.restore();
}

export async function laminaQueSera(hallazgo, estilo = 'noche') {
    const [imagen, resultado] = await Promise.all([
        portadaDe(hallazgo).then(imagenDe),
        calcularLogros(),
        cargarLetras()
    ]);
    const tipo = TIPOS[hallazgo.tipo] || TIPOS.curiosa;
    const { lienzo, pincel } = nuevoLienzo();
    const oscuro = estilo !== 'papel';

    if (oscuro) {
        const color = tipo.noche;
        fondoNoche(pincel, color);
        juego(pincel, '// Adivine', 110, 290, 26, NOCHE.oro);

        redondeado(pincel, 104, 334, 872, 1032, 40);
        pincel.fillStyle = color;
        pincel.fill();
        if (imagen) {
            fotoCubriendo(pincel, imagen, 118, 348, 844, 1004, 30);
        } else {
            sinFoto(pincel, 118, 348, 844, 1004, 30, NOCHE.tarjeta, color);
        }
        // Etiqueta del tipo: la única pista
        pincel.font = `20px ${LETRA_JUEGO}`;
        const anchoTipo = pincel.measureText(paraLetraJuego(tipo.nombre)).width + 48;
        redondeado(pincel, 150, 380, anchoTipo, 56, 28);
        pincel.fillStyle = NOCHE.fondo;
        pincel.fill();
        juego(pincel, tipo.nombre, 150 + anchoTipo / 2, 418, 20, color, 'center');
        signo(pincel, 880, 1310, 120, NOCHE.oro, NOCHE.fondo);

        titulo(pincel, '¿Qué será?', 110, 1500, 190, NOCHE.texto, 700);
        parrafo(pincel, 'Escriba su respuesta. Mañana le cuento qué era.', 112, 1566, { tamano: 34, color: NOCHE.suave, ancho: 860, maximo: 2 });
    } else {
        fondoPapel(pincel);
        juego(pincel, '// Adivine', 150, 280, 24, PAPEL.tinta);

        // La foto como polaroid torcida
        pincel.save();
        pincel.translate(540, 840);
        pincel.rotate(-0.03);
        pincel.fillStyle = 'rgb(60 40 20 / 0.18)';
        pincel.fillRect(-404, -474, 820, 980);
        pincel.fillStyle = '#FFFDF7';
        pincel.fillRect(-410, -480, 820, 980);
        if (imagen) {
            fotoCubriendo(pincel, imagen, -380, -450, 760, 800, 4);
        } else {
            sinFoto(pincel, -380, -450, 760, 800, 4, '#E6DCC6', PAPEL.suave);
        }
        juego(pincel, `${tipo.nombre} · ${LUGAR}`, 0, 430, 22, tipo.papel, 'center');
        pincel.restore();
        cinta(pincel, 540, 372, -0.05);
        signo(pincel, 850, 1220, 115, '#B0102F', '#FFFDF7');

        titulo(pincel, '¿Qué será?', 150, 1490, 170, PAPEL.tinta, 800);
        parrafo(pincel, 'Escriba su respuesta. Mañana le cuento qué era.', 152, 1556, { tamano: 32, color: PAPEL.suave, ancho: 820, maximo: 2 });
    }

    pie(pincel, estilo, resultado);
    return aBlob(lienzo);
}


/* ===== 6. ÁLBUM =====
   Todas las especies en el orden en que fueron apareciendo, y los
   huecos que faltan para la meta (100, después 150, 200…). */

export async function laminaAlbum(estilo = 'noche') {
    const [hallazgos, resultado] = await Promise.all([guardado.todos('hallazgos'), calcularLogros(), cargarLetras()]);
    const especies = [...primerasVeces(hallazgos).values()];
    const meta = Math.max(100, Math.ceil((especies.length + 1) / 50) * 50);

    const columnas = 10;
    const filas = meta / columnas;
    const hueco = 8;
    const lado = Math.min(86, Math.floor((900 - hueco * (filas - 1)) / filas) + hueco) - hueco;
    const anchoGrilla = columnas * lado + (columnas - 1) * hueco;
    const izquierda = (ANCHO - anchoGrilla) / 2;
    const arriba = 600;

    const imagenes = await Promise.all(especies.map((cada) => portadaDe(cada).then((registro) => miniaturaDe(registro, lado * 2))));

    const { lienzo, pincel } = nuevoLienzo();
    const oscuro = estilo !== 'papel';
    const tinta = oscuro ? NOCHE.texto : PAPEL.tinta;
    const suave = oscuro ? NOCHE.suave : PAPEL.suave;

    if (oscuro) {
        fondoNoche(pincel, NOCHE.lima);
    } else {
        fondoPapel(pincel);
    }
    const margen = oscuro ? 110 : 150;
    juego(pincel, `// Album de ${LUGAR}`, margen, 280, 24, oscuro ? NOCHE.oro : PAPEL.tinta);
    titulo(pincel, `${especies.length} de ${meta}`, margen - 4, 470, 200, tinta, 860 - (margen - 110));
    pincel.font = `400 36px ${LETRA_TEXTO}`;
    pincel.fillStyle = suave;
    pincel.textAlign = 'left';
    const faltan = meta - especies.length;
    pincel.fillText(`especies encontradas · faltan ${faltan}`, margen, 532);

    for (let i = 0; i < meta; i += 1) {
        const x = izquierda + (i % columnas) * (lado + hueco);
        const y = arriba + Math.floor(i / columnas) * (lado + hueco);
        const especie = especies[i];
        if (!especie) {
            // Hueco por llenar
            redondeado(pincel, x + 2, y + 2, lado - 4, lado - 4, 10);
            pincel.setLineDash([6, 6]);
            pincel.strokeStyle = oscuro ? 'rgb(255 255 255 / 0.24)' : 'rgb(52 40 30 / 0.26)';
            pincel.lineWidth = 2;
            pincel.stroke();
            pincel.setLineDash([]);
            continue;
        }
        const color = (TIPOS[especie.tipo] || TIPOS.curiosa)[oscuro ? 'noche' : 'papel'];
        redondeado(pincel, x, y, lado, lado, 12);
        pincel.fillStyle = color;
        pincel.fill();
        if (imagenes[i]) {
            fotoCubriendo(pincel, imagenes[i], x + 4, y + 4, lado - 8, lado - 8, 9);
        } else {
            redondeado(pincel, x + 4, y + 4, lado - 8, lado - 8, 9);
            pincel.fillStyle = oscuro ? NOCHE.tarjeta : '#E6DCC6';
            pincel.fill();
        }
    }

    // La última que entró, resaltada
    const ultima = especies.length - 1;
    if (ultima >= 0) {
        const x = izquierda + (ultima % columnas) * (lado + hueco);
        const y = arriba + Math.floor(ultima / columnas) * (lado + hueco);
        pincel.lineWidth = 5;
        pincel.strokeStyle = oscuro ? NOCHE.oro : '#B0102F';
        redondeado(pincel, x - 5, y - 5, lado + 10, lado + 10, 16);
        pincel.stroke();
    }

    pie(pincel, estilo, resultado, ultima >= 0 ? `La última: ${especies[ultima].nombre}` : '');
    return aBlob(lienzo);
}


/* ===== VER Y COMPARTIR ===== */

const LLAVE_ESTILO = 'cuaderno-estilo-lamina';
const ventana = document.querySelector('[data-lamina]');
const imagen = ventana.querySelector('[data-lamina-imagen]');
const cargando = ventana.querySelector('[data-lamina-cargando]');
const botonCompartir = ventana.querySelector('[data-lamina-compartir]');
const opcionesEstilo = ventana.querySelectorAll('[data-lamina-estilo]');
const opcionesFormato = ventana.querySelectorAll('[data-lamina-formato]');
const LLAVE_FORMATO = 'cuaderno-formato-lamina';

// En TikTok la descripción tapa abajo y los botones tapan la derecha:
// la lámina se achica a una tarjeta arriba a la izquierda, sobre ella misma borrosa.
async function paraTikTok(blob) {
    const original = await createImageBitmap(blob);
    const { lienzo, pincel } = nuevoLienzo();
    pincel.filter = 'blur(28px) brightness(0.45)';
    pincel.drawImage(original, -60, -60, ANCHO + 120, ALTO + 120);
    pincel.filter = 'none';
    pincel.fillStyle = 'rgb(8 9 10 / 0.35)';
    pincel.fillRect(0, 0, ANCHO, ALTO);

    const escala = 0.78;
    const x = 56;
    const y = 120;
    pincel.save();
    pincel.shadowColor = 'rgb(0 0 0 / 0.55)';
    pincel.shadowBlur = 40;
    pincel.shadowOffsetY = 16;
    redondeado(pincel, x, y, ANCHO * escala, ALTO * escala, 36);
    pincel.fillStyle = NOCHE.fondo;
    pincel.fill();
    pincel.restore();
    pincel.save();
    redondeado(pincel, x, y, ANCHO * escala, ALTO * escala, 36);
    pincel.clip();
    pincel.drawImage(original, x, y, ANCHO * escala, ALTO * escala);
    pincel.restore();
    original.close();
    return aBlob(lienzo);
}

let hacerActual = null;
let datosActuales = [];
let blobActual = null;
let nombreActual = 'lamina';
let direccionActual = null;

async function pintarLamina() {
    const estilo = localStorage.getItem(LLAVE_ESTILO) || 'noche';
    const formato = localStorage.getItem(LLAVE_FORMATO) || 'tiktok';
    opcionesEstilo.forEach((opcion) => {
        opcion.setAttribute('aria-pressed', String(opcion.dataset.laminaEstilo === estilo));
    });
    opcionesFormato.forEach((opcion) => {
        opcion.setAttribute('aria-pressed', String(opcion.dataset.laminaFormato === formato));
    });
    cargando.hidden = false;
    botonCompartir.disabled = true;

    const hacer = hacerActual;
    const hecha = await hacer(...datosActuales, estilo);
    const blob = formato === 'tiktok' ? await paraTikTok(hecha) : hecha;
    if (hacer !== hacerActual) {
        return;
    }
    blobActual = blob;
    if (direccionActual) {
        URL.revokeObjectURL(direccionActual);
    }
    direccionActual = URL.createObjectURL(blob);
    imagen.src = direccionActual;
    cargando.hidden = true;
    botonCompartir.disabled = false;
}

opcionesFormato.forEach((opcion) => {
    opcion.addEventListener('click', () => {
        localStorage.setItem(LLAVE_FORMATO, opcion.dataset.laminaFormato);
        pintarLamina();
    });
});

opcionesEstilo.forEach((opcion) => {
    opcion.addEventListener('click', () => {
        localStorage.setItem(LLAVE_ESTILO, opcion.dataset.laminaEstilo);
        pintarLamina();
    });
});

botonCompartir.addEventListener('click', async () => {
    if (!blobActual) {
        return;
    }
    const archivo = new File([blobActual], `${nombreActual}.jpg`, { type: 'image/jpeg' });
    try {
        if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
            await navigator.share({ files: [archivo] });
            return;
        }
    } catch (error) {
        // Cerró el menú sin compartir
        if (error.name === 'AbortError') {
            return;
        }
    }
    // En el computador se descarga
    const enlace = crear('a');
    enlace.href = direccionActual;
    enlace.download = archivo.name;
    enlace.click();
});

ventana.addEventListener('close', () => {
    // El aviso de cierre llega tarde: si ya se abrió otra, no se toca
    if (ventana.open) {
        return;
    }
    hacerActual = null;
    blobActual = null;
    cerrarImagenes();
    imagen.removeAttribute('src');
    if (direccionActual) {
        URL.revokeObjectURL(direccionActual);
        direccionActual = null;
    }
});

// hacer(...datos, estilo) → Promise<Blob>
export function abrirLamina(hacer, datos, nombre = 'lamina') {
    hacerActual = hacer;
    datosActuales = datos;
    nombreActual = nombre;
    imagen.removeAttribute('src');
    cargando.textContent = 'Preparando…';
    if (!ventana.open) {
        abrirDialogo(ventana);
    }
    pintarLamina().catch((error) => {
        console.error(error);
        cargando.textContent = 'No se pudo hacer la lámina';
    });
}

export function nombreArchivo(texto) {
    return sinTildes(texto || 'lamina')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'lamina';
}
