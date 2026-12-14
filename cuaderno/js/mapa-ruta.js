/* ===== DIBUJO DE LA RUTA =====
   El camino como una línea, sin mapa de fondo (funciona sin señal y
   no muestra calles ni casas, solo la forma). Verde donde empezó,
   bandera donde va o terminó y un punto de color por cada registro. */

const SVG = 'http://www.w3.org/2000/svg';
const LADO = 100;
const MARGEN = 10;

function nuevo(etiqueta, atributos) {
    const elemento = document.createElementNS(SVG, etiqueta);
    Object.entries(atributos).forEach(([nombre, valor]) => elemento.setAttribute(nombre, valor));
    return elemento;
}

// Lat/lon → puntos del dibujo. La longitud se encoge con el coseno de la
// latitud (en Yotoco casi nada, pero así no sale estirado) y todo cabe
// en el cuadro sin deformarse.
function proyector(todos) {
    const latMedia = todos.reduce((suma, cada) => suma + cada[0], 0) / todos.length;
    const encoge = Math.cos((latMedia * Math.PI) / 180);
    const xs = todos.map((cada) => cada[1] * encoge);
    const ys = todos.map((cada) => -cada[0]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const ancho = Math.max(...xs) - minX || 1e-6;
    const alto = Math.max(...ys) - minY || 1e-6;
    const escala = (LADO - MARGEN * 2) / Math.max(ancho, alto);
    const sobraX = (LADO - MARGEN * 2 - ancho * escala) / 2;
    const sobraY = (LADO - MARGEN * 2 - alto * escala) / 2;

    return (punto) => [
        (MARGEN + sobraX + (punto[1] * encoge - minX) * escala).toFixed(1),
        (MARGEN + sobraY + (-punto[0] - minY) * escala).toFixed(1)
    ];
}

/* dibujarRuta(svg, puntos, marcas, { enVivo })
   marcas: [{ lat, lon, tipo }] de los registros con ubicación. */
export function dibujarRuta(svg, puntos, marcas = [], opciones = {}) {
    svg.setAttribute('viewBox', `0 0 ${LADO} ${LADO}`);
    svg.replaceChildren();

    const conUbicacion = marcas.filter((cada) => Number.isFinite(cada.lat) && Number.isFinite(cada.lon));
    const todos = [...puntos, ...conUbicacion.map((cada) => [cada.lat, cada.lon])];

    // Sin camino todavía: una brújula esperando
    if (todos.length < 2) {
        svg.dataset.vacio = '';
        svg.append(
            nuevo('circle', { class: 'ruta-dibujo__espera', cx: 50, cy: 50, r: 26 }),
            nuevo('path', { class: 'ruta-dibujo__aguja', d: 'M50 30 L56 50 L50 70 L44 50 Z' })
        );
        return;
    }
    delete svg.dataset.vacio;

    const aDibujo = proyector(todos);

    // Cuadrícula de fondo, como papel de libreta
    const rejilla = nuevo('g', { class: 'ruta-dibujo__rejilla' });
    for (let i = 20; i < LADO; i += 20) {
        rejilla.append(
            nuevo('line', { x1: i, y1: 0, x2: i, y2: LADO }),
            nuevo('line', { x1: 0, y1: i, x2: LADO, y2: i })
        );
    }
    svg.append(rejilla);

    if (puntos.length >= 2) {
        const trazo = puntos.map((punto, i) => `${i ? 'L' : 'M'}${aDibujo(punto).join(' ')}`).join(' ');
        svg.append(nuevo('path', { class: 'ruta-dibujo__sombra', d: trazo }));
        const linea = nuevo('path', { class: 'ruta-dibujo__linea', d: trazo, pathLength: 1 });
        svg.append(linea);
    }

    conUbicacion.forEach((marca) => {
        const [x, y] = aDibujo([marca.lat, marca.lon]);
        svg.append(nuevo('circle', { class: `ruta-dibujo__marca ruta-dibujo__marca--${marca.tipo}`, cx: x, cy: y, r: 3.2 }));
    });

    if (puntos.length) {
        const [xa, ya] = aDibujo(puntos[0]);
        svg.append(nuevo('circle', { class: 'ruta-dibujo__salida', cx: xa, cy: ya, r: 3.6 }));
        const [xb, yb] = aDibujo(puntos[puntos.length - 1]);
        const final = nuevo('circle', { class: opciones.enVivo ? 'ruta-dibujo__aqui' : 'ruta-dibujo__llegada', cx: xb, cy: yb, r: 3.6 });
        svg.append(final);
    }
}
