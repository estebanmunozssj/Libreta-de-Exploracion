/* ===== PULIR TRAZOS =====
   Convierte los puntos que deja el dedo en un camino SVG ("d").
   Sin pulir: el trazo tal cual, apenas suavizado.
   Pulido:
   1. Quita el temblor del dedo (promedia y deja los puntos que importan).
   2. Si el trazo es casi recto, lo vuelve una recta.
   3. Si termina cerca de donde empezó, cierra la forma.
   4. Une los puntos con curvas suaves.
   El dibujo sigue siendo el mío: no inventa nada, solo lo limpia. */


/* ===== MEDIDAS ===== */

function distancia(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function largoDe(puntos) {
    let largo = 0;
    for (let i = 1; i < puntos.length; i += 1) {
        largo += distancia(puntos[i - 1], puntos[i]);
    }
    return largo;
}

// Qué tan lejos queda un punto de la recta que va de a a b
export function distanciaARecta(punto, a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const largo2 = dx * dx + dy * dy;

    if (largo2 === 0) {
        return distancia(punto, a);
    }

    let t = ((punto[0] - a[0]) * dx + (punto[1] - a[1]) * dy) / largo2;
    t = Math.max(0, Math.min(1, t));
    return distancia(punto, [a[0] + t * dx, a[1] + t * dy]);
}


/* ===== 1. QUITAR EL TEMBLOR =====
   Busca el punto que más se sale de la recta entre el primero y el
   último. Si se sale poco, sobran todos los del medio; si se sale
   mucho, se queda y se repite a cada lado. */

function simplificar(puntos, tolerancia) {
    if (puntos.length < 3) {
        return puntos;
    }

    const primero = puntos[0];
    const ultimo = puntos[puntos.length - 1];
    let mayor = 0;
    let posicion = 0;

    for (let i = 1; i < puntos.length - 1; i += 1) {
        const lejos = distanciaARecta(puntos[i], primero, ultimo);
        if (lejos > mayor) {
            mayor = lejos;
            posicion = i;
        }
    }

    if (mayor <= tolerancia) {
        return [primero, ultimo];
    }

    const izquierda = simplificar(puntos.slice(0, posicion + 1), tolerancia);
    const derecha = simplificar(puntos.slice(posicion), tolerancia);
    return izquierda.slice(0, -1).concat(derecha);
}


/* ===== 0. PROMEDIAR =====
   Cada punto se corre hacia el promedio de sus vecinos: el
   temblorcito del dedo se aplana sin cambiar la forma.
   La punta y el final se quedan donde estaban. */

function promediar(puntos, cerrado, vecinos = 2) {
    const total = puntos.length;

    return puntos.map((punto, i) => {
        if (!cerrado && (i < vecinos || i >= total - vecinos)) {
            return punto;
        }

        // Solo cuentan los vecinos cercanos (a menos de 6 unidades):
        // así una onda hecha a propósito no se aplana
        let x = 0;
        let y = 0;
        let cuantos = 0;
        for (let j = -vecinos; j <= vecinos; j += 1) {
            const otro = puntos[(i + j + total) % total];
            if (distancia(punto, otro) <= 6) {
                x += otro[0];
                y += otro[1];
                cuantos += 1;
            }
        }
        return [x / cuantos, y / cuantos];
    });
}


/* ===== PREPARAR UN TRAZO =====
   Devuelve { puntos, cerrado } listos para volverlos camino. */

function prepararTrazo(trazo, pulido) {
    const puntos = trazo.puntos;
    let cerrado = trazo.herramienta === 'relleno';

    if (!pulido || puntos.length < 3) {
        return { puntos, cerrado };
    }

    const inicio = puntos[0];
    const fin = puntos[puntos.length - 1];
    const largo = largoDe(puntos);

    // 2. ¿Casi recto? Se vuelve recta
    if (!cerrado) {
        let desvio = 0;
        puntos.forEach((punto) => {
            desvio = Math.max(desvio, distanciaARecta(punto, inicio, fin));
        });
        if (desvio < Math.max(2.5, largo * 0.035) && distancia(inicio, fin) > largo * 0.9) {
            return { puntos: [inicio, fin], cerrado: false };
        }
    }

    // 3. ¿Terminó cerca de donde empezó? Se cierra
    if (!cerrado && largo > 40 && distancia(inicio, fin) < Math.max(10, largo * 0.08)) {
        cerrado = true;
    }

    // 1. Sin temblor: primero se promedia y luego se dejan los puntos
    // que importan (los rellenos se limpian un poco más)
    const tolerancia = cerrado ? 2.4 : Math.max(1.6, trazo.grosor * 0.35);
    let limpios = simplificar(promediar(puntos, cerrado), tolerancia);

    // Si se cierra, el último punto sobra (el camino vuelve solo al primero)
    if (cerrado && limpios.length > 3 && distancia(limpios[0], limpios[limpios.length - 1]) < 12) {
        limpios = limpios.slice(0, -1);
    }

    return { puntos: limpios, cerrado };
}


/* ===== DE PUNTOS A CAMINO SVG ===== */

// Un decimal basta y el archivo queda más liviano
function n(numero) {
    return Math.round(numero * 10) / 10;
}

// 4. Curvas suaves que pasan por todos los puntos (Catmull-Rom)
function caminoSuave(puntos, cerrado) {
    const total = puntos.length;
    const punto = (i) => {
        if (cerrado) {
            return puntos[(i + total) % total];
        }
        return puntos[Math.max(0, Math.min(total - 1, i))];
    };

    let d = `M${n(puntos[0][0])} ${n(puntos[0][1])}`;
    const tramos = cerrado ? total : total - 1;

    for (let i = 0; i < tramos; i += 1) {
        const p0 = punto(i - 1);
        const p1 = punto(i);
        const p2 = punto(i + 1);
        const p3 = punto(i + 2);

        const c1x = p1[0] + (p2[0] - p0[0]) / 6;
        const c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6;
        const c2y = p2[1] - (p3[1] - p1[1]) / 6;

        d += `C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(p2[0])} ${n(p2[1])}`;
    }

    return cerrado ? `${d}Z` : d;
}

// Sin pulir: pasa por la mitad entre cada par de puntos (quita los picos)
function caminoCrudo(puntos, cerrado) {
    let d = `M${n(puntos[0][0])} ${n(puntos[0][1])}`;

    for (let i = 1; i < puntos.length - 1; i += 1) {
        const medioX = (puntos[i][0] + puntos[i + 1][0]) / 2;
        const medioY = (puntos[i][1] + puntos[i + 1][1]) / 2;
        d += `Q${n(puntos[i][0])} ${n(puntos[i][1])} ${n(medioX)} ${n(medioY)}`;
    }

    const ultimo = puntos[puntos.length - 1];
    d += `L${n(ultimo[0])} ${n(ultimo[1])}`;
    return cerrado ? `${d}Z` : d;
}


/* ===== LO QUE USAN LOS DEMÁS =====
   Devuelve { d, cerrado } de un trazo. */

export function caminoDe(trazo, pulido) {
    const { puntos, cerrado } = prepararTrazo(trazo, pulido);

    // Un toque sin mover el dedo: un punto
    if (puntos.length === 1) {
        return { d: `M${n(puntos[0][0])} ${n(puntos[0][1])}h0.01`, cerrado: false };
    }

    if (puntos.length === 2) {
        const [a, b] = puntos;
        return { d: `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`, cerrado: false };
    }

    const d = pulido ? caminoSuave(puntos, cerrado) : caminoCrudo(puntos, cerrado);
    return { d, cerrado };
}
