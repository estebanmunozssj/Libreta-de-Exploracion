/* ===== FIESTA =====
   Al guardar un registro que sumó puntos: salen cuadritos de colores
   desde el botón y sube un "+N PE". Va encima de todo y se borra sola,
   así que sigue aunque la pantalla cambie por detrás. */

'use strict';

const COLORES = ['#B4FF00', '#FFC21A', '#E0103A', '#F2F4EC', '#74B200'];
const CUADRITOS = 16;

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Centro del elemento (o del pie de la pantalla si no hay)
function origenDe(elemento) {
    if (elemento && elemento.isConnected) {
        const caja = elemento.getBoundingClientRect();
        if (caja.width) {
            return { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2 };
        }
    }
    return { x: window.innerWidth / 2, y: window.innerHeight - 80 };
}

export function festejar(puntos, desde) {
    const { x, y } = origenDe(desde);
    const capa = document.createElement('div');
    capa.className = 'fiesta';
    capa.setAttribute('aria-hidden', 'true');
    document.body.append(capa);

    // Un toquecito en los Android que lo permiten
    if (navigator.vibrate) {
        navigator.vibrate(18);
    }

    const animaciones = [];

    // "+N PE" sube y se desvanece
    const etiqueta = document.createElement('span');
    etiqueta.className = 'fiesta__puntos';
    etiqueta.textContent = `+${puntos} PE`;
    etiqueta.style.left = `${x}px`;
    etiqueta.style.top = `${y}px`;
    capa.append(etiqueta);

    const subir = sinMovimiento()
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }]
        : [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.9)' },
            { opacity: 1, transform: 'translate(-50%, -130%) scale(1.08)', offset: 0.25 },
            { opacity: 1, transform: 'translate(-50%, -190%) scale(1)', offset: 0.75 },
            { opacity: 0, transform: 'translate(-50%, -230%) scale(1)' }
        ];
    animaciones.push(etiqueta.animate(subir, { duration: 1100, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }));

    // Los cuadritos (como pixeles del ícono) salen en abanico y caen
    if (!sinMovimiento()) {
        for (let i = 0; i < CUADRITOS; i += 1) {
            const cuadrito = document.createElement('span');
            cuadrito.className = 'fiesta__cuadrito';
            cuadrito.style.left = `${x}px`;
            cuadrito.style.top = `${y}px`;
            cuadrito.style.backgroundColor = COLORES[i % COLORES.length];
            capa.append(cuadrito);

            // Hacia arriba, abiertos entre -160° y -20°
            const angulo = (-160 + (140 * i) / (CUADRITOS - 1) + (Math.random() * 14 - 7)) * (Math.PI / 180);
            const fuerza = 90 + Math.random() * 90;
            const dx = Math.cos(angulo) * fuerza;
            const dy = Math.sin(angulo) * fuerza;
            const giro = Math.random() * 360 - 180;

            animaciones.push(cuadrito.animate([
                { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${giro / 2}deg)`, opacity: 1, offset: 0.45 },
                { transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + 140}px)) rotate(${giro}deg)`, opacity: 0 }
            ], { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }));
        }
    }

    Promise.all(animaciones.map((cada) => cada.finished)).finally(() => capa.remove());
}
