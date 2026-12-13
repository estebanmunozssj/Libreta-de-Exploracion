/* ===== IDEAS PARA SALIR =====
   Qué buscar en cada sección, dónde, a qué hora y cómo grabarlo para
   un video. Tocar "Lo encontré" abre la cámara y el registro nace con
   el menú ya marcado (cuaderno.js lee data-idea).

   Primero salen las que tocan a esta hora y las que no tengo todavía.
   Las que ya tengo quedan al final con su ✓.

   cuando: franjas en que es más fácil (vacío = a cualquier hora)
   detalles: lo que se marca solo en el menú de la sección (js/menus.js) */

import { crear } from './avisos.js';


export const IDEAS = [

    /* ===== PLANTAS ===== */
    {
        id: 'dormidera', tipo: 'planta', icono: '🌱',
        titulo: 'Una hoja que se cierre al tocarla',
        donde: 'Potreros y orillas de camino, pegada al piso',
        pista: 'Es la dormidera: hojitas como plumas que se doblan apenas las roza.',
        toma: 'Grábela de cerca en el momento en que la toca: se cierra en segundos.',
        detalles: { forma: 'hierba' }
    },
    {
        id: 'florecido', tipo: 'planta', icono: '🌼',
        titulo: 'Un árbol florecido',
        donde: 'Potreros, carreteras y bordes de bosque',
        pista: 'De lejos se ve la copa de un solo color: amarilla, rosada o morada.',
        toma: 'Primero lejos (el árbol entero) y después la flor de cerca.',
        detalles: { forma: 'arbol', momento: ['flor'] }
    },
    {
        id: 'yarumo', tipo: 'planta', icono: '🖐️',
        titulo: 'Un yarumo',
        donde: 'Bordes de bosque y laderas que se derrumbaron',
        pista: 'Hojas grandes como una mano abierta, blancas o plateadas por debajo.',
        toma: 'Voltee una hoja contra el cielo: lo plateado se ve muy bien.',
        detalles: { forma: 'arbol' }
    },
    {
        id: 'hojaGigante', tipo: 'planta', icono: '🍃',
        titulo: 'Una hoja más grande que su cara',
        donde: 'Cerca de quebradas y en el bosque húmedo',
        pista: 'Busque donde hay sombra y agua: ahí crecen las hojas más grandes.',
        toma: 'Póngase la hoja al lado de la cara o de la mano para que se vea el tamaño.',
        detalles: {}
    },
    {
        id: 'florVisitada', tipo: 'planta', icono: '🐝',
        titulo: 'Una flor con visita',
        donde: 'Jardines, cercas vivas y bordes de camino',
        cuando: ['manana'],
        pista: 'Quédese quieto dos minutos frente a una mata florecida: siempre llega alguien.',
        toma: 'Enfoque la flor y espere: el video es cuando llega la abeja o el colibrí.',
        detalles: { momento: ['flor'] }
    },
    {
        id: 'hongo', tipo: 'planta', icono: '🍄',
        titulo: 'Un hongo',
        donde: 'Troncos caídos y hojarasca, en sombra',
        pista: 'Salen más uno o dos días después de llover.',
        toma: 'Póngase a la altura del hongo, casi en el piso, y fotografíelo de lado.',
        detalles: { forma: 'hongo' }
    },
    {
        id: 'epifita', tipo: 'planta', icono: '🌺',
        titulo: 'Una planta viviendo encima de un árbol',
        donde: 'Ramas de árboles viejos',
        pista: 'Bromelias (como piñitas) u orquídeas pegadas a las ramas, sin tocar el piso.',
        toma: 'Haga zoom desde abajo y después muestre lo alto que está.',
        detalles: { forma: 'encima' }
    },
    {
        id: 'bejuco', tipo: 'planta', icono: '🌿',
        titulo: 'Un bejuco que se trepa',
        donde: 'Bordes de bosque y cercas',
        pista: 'Siga el tallo con la vista: ¿se enrolla o se agarra con ganchitos?',
        toma: 'Recorra el bejuco con la cámara de abajo hacia arriba.',
        detalles: { forma: 'enredadera' }
    },
    {
        id: 'frutoPajaros', tipo: 'planta', icono: '🫐',
        titulo: 'Un fruto que coman los pájaros',
        donde: 'Árboles y arbustos con frutos pequeños',
        cuando: ['amanecer', 'manana'],
        pista: 'Si hay pájaros saltando en una mata, mire qué están comiendo.',
        toma: 'El fruto de cerca y, si puede, el pájaro comiéndolo.',
        detalles: { momento: ['fruto'] }
    },
    {
        id: 'semillaViajera', tipo: 'planta', icono: '🪂',
        titulo: 'Una semilla viajera',
        donde: 'Potreros y caminos',
        pista: 'Las que vuelan (con alas o pelusa) o las que se pegan a la ropa.',
        toma: 'Suéltela frente a la cámara y grábela cayendo.',
        detalles: { momento: ['fruto'] }
    },
    {
        id: 'remedio', tipo: 'planta', icono: '🫖',
        titulo: 'Una planta de remedio',
        donde: 'Huertas y solares de las casas',
        pista: 'Pregúntele a alguien mayor cuál usa y para qué. Anótelo en "Completar en casa".',
        toma: 'Grabe a la persona contando para qué sirve (con su permiso).',
        detalles: {}
    },
    {
        id: 'gigante', tipo: 'planta', icono: '🌳',
        titulo: 'El árbol más grande que encuentre',
        donde: 'Potreros, plazas y orillas de quebrada',
        pista: 'Mida el tronco abrazándolo: ¿cuántos brazos necesita?',
        toma: 'Póngase al pie del árbol para que se vea lo pequeño que queda usted.',
        detalles: { forma: 'arbol' }
    },

    /* ===== ANIMALES ===== */
    {
        id: 'colibri', tipo: 'animal', icono: '🐦',
        titulo: 'Un colibrí tomando néctar',
        donde: 'Matas florecidas, sobre todo de flores rojas o en tubo',
        cuando: ['amanecer', 'manana'],
        pista: 'Vuelve a las mismas flores cada rato: espérelo en una.',
        toma: 'Cámara lenta: las alas se ven en el video aunque a simple vista no.',
        detalles: { grupo: 'ave', haciendo: ['comiendo'] }
    },
    {
        id: 'arrieras', tipo: 'animal', icono: '🐜',
        titulo: 'Hormigas arrieras cargando hojas',
        donde: 'Caminitos limpios en el piso del bosque o del potrero',
        pista: 'Siga la fila hasta encontrar de dónde cortan las hojas.',
        toma: 'Cámara lenta, con el celular en el piso al lado de la fila.',
        detalles: { grupo: 'insecto', haciendo: ['comiendo'], cuantos: 'muchos' }
    },
    {
        id: 'aullador', tipo: 'animal', icono: '🐒',
        titulo: 'El mono aullador',
        donde: 'Copas altas del bosque',
        cuando: ['amanecer', 'atardecer'],
        pista: 'Se oye antes de verse: un rugido largo que viaja lejos.',
        toma: 'Aunque no lo vea, grabe el sonido. Ese audio solo ya es un video.',
        detalles: { grupo: 'mamifero', haciendo: ['cantando'], como: 'oido' }
    },
    {
        id: 'carpintero', tipo: 'animal', icono: '🪵',
        titulo: 'Un pájaro carpintero',
        donde: 'Troncos secos y postes',
        cuando: ['amanecer', 'manana'],
        pista: 'Oiga el toc-toc-toc y busque hacia dónde suena.',
        toma: 'Grabe con sonido: el golpeteo es lo que engancha.',
        detalles: { grupo: 'ave' }
    },
    {
        id: 'morfo', tipo: 'animal', icono: '🦋',
        titulo: 'Una mariposa azul metálico',
        donde: 'Caminos dentro del bosque y orillas de quebrada',
        cuando: ['manana', 'mediodia'],
        pista: 'Vuela a saltos y brilla cuando le da el sol. Por debajo es café.',
        toma: 'Mejor video que foto: grábela pasando por el camino.',
        detalles: { grupo: 'mariposa', haciendo: ['volando'] }
    },
    {
        id: 'lagartija', tipo: 'animal', icono: '🦎',
        titulo: 'Una lagartija tomando sol',
        donde: 'Piedras, cercas y paredes con sol',
        cuando: ['manana', 'mediodia'],
        pista: 'Acérquese despacio y sin sombra encima: si la tapa, se va.',
        toma: 'Haga zoom desde lejos y acérquese un paso a la vez.',
        detalles: { grupo: 'reptil', haciendo: ['quieto'] }
    },
    {
        id: 'rana', tipo: 'animal', icono: '🐸',
        titulo: 'Una rana o un sapo',
        donde: 'Charcos, quebradas y jardines después de llover',
        cuando: ['noche', 'atardecer'],
        pista: 'Salga con linterna y siga el canto.',
        toma: 'Linterna de lado (no de frente) para que no salga plana.',
        detalles: { grupo: 'anfibio' }
    },
    {
        id: 'telarana', tipo: 'animal', icono: '🕸️',
        titulo: 'Una telaraña con su dueña',
        donde: 'Entre ramas, cercas y matorrales',
        cuando: ['amanecer'],
        pista: 'Temprano el rocío la hace brillar y se ve desde lejos.',
        toma: 'Póngase con el sol detrás de la telaraña: se ilumina toda.',
        detalles: { grupo: 'arana', haciendo: ['quieto'] }
    },
    {
        id: 'ganado', tipo: 'animal', icono: '🐄',
        titulo: 'Un ave que acompaña al ganado',
        donde: 'Potreros con vacas',
        pista: 'Garzas blancas o pájaros negros caminando al lado de las vacas. ¿Qué buscan?',
        toma: 'Grabe un rato: se ve cómo atrapan los bichos que la vaca espanta.',
        detalles: { grupo: 'ave', haciendo: ['comiendo'] }
    },
    {
        id: 'cantoNoche', tipo: 'animal', icono: '🌙',
        titulo: 'Algo que cante de noche',
        donde: 'Afuera de la casa, lejos de ruido',
        cuando: ['noche'],
        pista: 'Grillos, ranas, búhos: apague la luz y escuche un minuto.',
        toma: 'Grabe 20 segundos con la pantalla negra: el sonido es el video.',
        detalles: { haciendo: ['cantando'], como: 'oido' }
    },
    {
        id: 'nidoActivo', tipo: 'animal', icono: '🪺',
        titulo: 'Un pájaro llevando comida al nido',
        donde: 'Árboles, aleros y matorrales',
        cuando: ['amanecer', 'manana'],
        pista: 'Si ve un pájaro entrando y saliendo del mismo sitio, ahí hay nido.',
        toma: 'Siempre de lejos y con zoom. No lo toque ni se acerque.',
        detalles: { grupo: 'ave', haciendo: ['nido', 'cria'] }
    },

    /* ===== LUGARES ===== */
    {
        id: 'amanecer', tipo: 'lugar', icono: '🌅',
        titulo: 'Un mirador para ver amanecer',
        donde: 'Una loma con vista hacia el oriente',
        cuando: ['amanecer'],
        pista: 'Llegue 20 minutos antes de que salga el sol.',
        toma: 'Celular quieto (apóyelo en una piedra) y grabe 30 s para hacerlo rápido.',
        detalles: { sitio: 'mirador', hora: ['amanecer'] }
    },
    {
        id: 'atardecer', tipo: 'lugar', icono: '🌇',
        titulo: 'Un sitio para ver el atardecer',
        donde: 'Una loma con vista hacia el occidente',
        cuando: ['tarde', 'atardecer'],
        pista: 'Lo mejor es los 10 minutos después de que se esconde el sol.',
        toma: 'Póngase usted de silueta contra el cielo.',
        detalles: { sitio: 'mirador', hora: ['atardecer'] }
    },
    {
        id: 'valle', tipo: 'lugar', icono: '🏞️',
        titulo: 'Un punto con vista al valle',
        donde: 'Lomas y caminos altos',
        pista: 'Busque desde dónde se ve el río Cauca o los pueblos de abajo.',
        toma: 'Gire despacio de un lado al otro, sin cortar.',
        detalles: { sitio: 'mirador' }
    },
    {
        id: 'charco', tipo: 'lugar', icono: '💧',
        titulo: 'Un charco para bañarse',
        donde: 'Quebradas',
        cuando: ['mediodia', 'tarde'],
        pista: 'Pregunte a la gente del lugar: siempre hay uno que todos conocen.',
        toma: 'El agua de cerca y después todo el charco desde arriba.',
        detalles: { sitio: 'quebrada', agua: 'banarse' }
    },
    {
        id: 'cascada', tipo: 'lugar', icono: '🌊',
        titulo: 'Una cascada',
        donde: 'Subiendo por una quebrada',
        pista: 'Si oye el agua más fuerte, siga ese sonido.',
        toma: 'Grabe el sonido de cerca y después aléjese para mostrar la altura.',
        detalles: { sitio: 'cascada' }
    },
    {
        id: 'silencio', tipo: 'lugar', icono: '🎧',
        titulo: 'Un sitio donde solo se oiga monte',
        donde: 'Dentro del bosque, lejos de carreteras',
        pista: 'Deténgase y cuente: ¿cuántos sonidos distintos oye?',
        toma: 'Grabe 15 segundos sin hablar. Sirve de fondo para otros videos.',
        detalles: { sitio: 'bosque' }
    },
    {
        id: 'caminoViejo', tipo: 'lugar', icono: '🥾',
        titulo: 'Un camino viejo de piedra o de herradura',
        donde: 'Entre veredas',
        pista: 'Pregunte por dónde se andaba antes de que hubiera carretera.',
        toma: 'Camine grabando el piso y suba la cámara despacio hacia el camino.',
        detalles: { sitio: 'camino' }
    },
    {
        id: 'arbolEncuentro', tipo: 'lugar', icono: '🌳',
        titulo: 'Un árbol donde todo el mundo se encuentra',
        donde: 'Plazas, cruces de camino, potreros',
        pista: 'Esos árboles siempre tienen nombre o historia: pregunte.',
        toma: 'Que se vea la gente o el camino al lado, para la escala.',
        detalles: { sitio: 'arbol' }
    },
    {
        id: 'historia', tipo: 'lugar', icono: '🏚️',
        titulo: 'Un rincón con historia',
        donde: 'Un trapiche, un puente viejo, una casa abandonada',
        pista: 'Pregúntele a alguien mayor qué pasaba ahí. Anótelo en "Completar en casa".',
        toma: 'Primero el detalle viejo (una puerta, una piedra) y después el lugar entero.',
        detalles: { sitio: 'otro' }
    },
    {
        id: 'cueva', tipo: 'lugar', icono: '🕳️',
        titulo: 'Una cueva o un hueco entre las piedras',
        donde: 'Laderas rocosas y orillas de quebrada',
        pista: 'No entre solo ni sin linterna, y mire bien antes de meter la mano.',
        toma: 'Grabe desde la entrada hacia adentro con la linterna prendida.',
        detalles: { sitio: 'cueva', llegar: 'duro' }
    },

    /* ===== MISTERIOS ===== */
    {
        id: 'pluma', tipo: 'curiosa', icono: '🪶',
        titulo: 'Una pluma',
        donde: 'Debajo de árboles donde se paran los pájaros',
        pista: '¿De qué color es y de qué tamaño? Con eso se adivina de qué pájaro es.',
        toma: 'Sobre la palma de la mano, para que se vea el tamaño.',
        detalles: { material: 'pluma', origen: 'natural' }
    },
    {
        id: 'huella', tipo: 'curiosa', icono: '🐾',
        titulo: 'Una huella en el barro',
        donde: 'Caminos de tierra y orillas de quebrada',
        pista: 'Después de llover se marcan mejor. Cuente los dedos.',
        toma: 'Ponga una moneda al lado y fotografíela desde arriba.',
        detalles: { material: 'huella', origen: 'natural' }
    },
    {
        id: 'espuma', tipo: 'curiosa', icono: '🫧',
        titulo: 'Espuma pegada a un tallo',
        donde: 'Matas y pastos de los potreros',
        pista: 'Parece saliva, pero adentro hay alguien escondido. ¿Quién será?',
        toma: 'De muy cerca: la espuma con la luz de lado se ve brillante.',
        detalles: { material: 'otro', origen: 'natural' }
    },
    {
        id: 'agalla', tipo: 'curiosa', icono: '🔴',
        titulo: 'Una bolita rara en una hoja',
        donde: 'Hojas de árboles y arbustos',
        pista: 'Bultos o pelotitas que le salen a la hoja. No es una fruta.',
        toma: 'Por encima y por debajo de la hoja.',
        detalles: { material: 'otro', origen: 'natural' }
    },
    {
        id: 'muda', tipo: 'curiosa', icono: '🐍',
        titulo: 'Una piel vacía',
        donde: 'Troncos, piedras y paredes',
        pista: 'Culebras, cigarras y arañas dejan su piel vieja entera.',
        toma: 'Grábela girándola despacio: se ve la forma del animal.',
        detalles: { material: 'cascara', origen: 'natural' }
    },
    {
        id: 'hueso', tipo: 'curiosa', icono: '🦴',
        titulo: 'Un hueso o un cráneo pequeño',
        donde: 'Potreros y orillas de camino',
        pista: 'Mire los dientes del cráneo: dicen qué comía el animal.',
        toma: 'Sobre una hoja o un pañuelo, con algo para la escala.',
        detalles: { material: 'hueso', origen: 'natural' }
    },
    {
        id: 'cascara', tipo: 'curiosa', icono: '🥚',
        titulo: 'Una cáscara rota',
        donde: 'Debajo de árboles con frutos o con nidos',
        pista: 'Huevo, semilla o fruto: ¿quién la rompió y cómo?',
        toma: 'Muestre el borde roto de cerca: ahí está la pista.',
        detalles: { material: 'cascara', origen: 'natural' }
    },
    {
        id: 'hueco', tipo: 'curiosa', icono: '🕳️',
        titulo: 'Un hueco en la tierra o en un tronco',
        donde: 'Barrancos, troncos viejos y potreros',
        pista: '¿Quién vive ahí? Mire si hay tierra recién sacada o huellas.',
        toma: 'Déjelo grabando un rato desde lejos, por si sale alguien.',
        detalles: { material: 'otro', origen: 'natural' }
    },
    {
        id: 'piedra', tipo: 'curiosa', icono: '🪨',
        titulo: 'Una piedra rara',
        donde: 'Quebradas y caminos',
        pista: 'Con rayas, que brille, muy liviana o con una forma rara.',
        toma: 'Mojada se ven mejor los colores.',
        detalles: { material: 'piedra', origen: 'natural' }
    },
    {
        id: 'viejo', tipo: 'curiosa', icono: '🏺',
        titulo: 'Algo viejo hecho por gente',
        donde: 'Orillas de quebrada, caminos viejos, ruinas',
        pista: 'Un pedazo de vasija, una botella vieja, una herradura.',
        toma: 'Muéstrelo donde lo encontró antes de recogerlo.',
        detalles: { origen: 'gente' }
    }
];


/* ===== LA HORA =====
   Las mismas franjas que el menú de lugares. */

export function franjaAhora(fecha = new Date()) {
    const minutos = fecha.getHours() * 60 + fecha.getMinutes();
    if (minutos >= 5 * 60 && minutos < 7 * 60) return 'amanecer';
    if (minutos >= 7 * 60 && minutos < 11 * 60) return 'manana';
    if (minutos >= 11 * 60 && minutos < 14 * 60) return 'mediodia';
    if (minutos >= 14 * 60 && minutos < 17 * 60 + 30) return 'tarde';
    if (minutos >= 17 * 60 + 30 && minutos < 18 * 60 + 45) return 'atardecer';
    return 'noche';
}

const NOMBRE_FRANJA = {
    amanecer: 'al amanecer',
    manana: 'en la mañana',
    mediodia: 'al mediodía',
    tarde: 'en la tarde',
    atardecer: 'al atardecer',
    noche: 'de noche'
};

const SECCION = { planta: 'Planta', animal: 'Animal', lugar: 'Lugar', curiosa: 'Misterio' };

const esDeAhora = (idea, franja) => (idea.cuando || []).includes(franja);

export function ideaPorId(id) {
    return IDEAS.find((idea) => idea.id === id) || null;
}

// Cuáles ya tengo: un registro hecho desde esa idea
function hechas(hallazgos) {
    const ids = new Map();
    hallazgos.forEach((cada) => {
        if (cada.idea && !ids.has(cada.idea)) {
            ids.set(cada.idea, cada.id);
        }
    });
    return ids;
}

// Primero las de esta hora, después las demás que me faltan, al final las hechas
function ordenar(ideas, listas, franja) {
    const puntos = (idea) => (listas.has(idea.id) ? 2 : 0) - (esDeAhora(idea, franja) ? 1 : 0);
    return [...ideas].sort((a, b) => puntos(a) - puntos(b));
}


/* ===== UNA TARJETA ===== */

// conSeccion: en el inicio se dice de qué sección es
function tarjetaIdea(idea, registroId, franja, conSeccion = false) {
    const tarjeta = crear('article', 'idea');
    tarjeta.dataset.tipo = idea.tipo;
    if (registroId) {
        tarjeta.classList.add('idea--hecha');
    }

    const cabeza = crear('div', 'idea__cabeza');
    cabeza.append(crear('span', 'idea__icono', idea.icono));
    const textos = crear('div', 'idea__textos');
    textos.append(crear('h3', 'idea__titulo', idea.titulo));
    textos.append(crear('p', 'idea__donde', conSeccion ? `${SECCION[idea.tipo]} · ${idea.donde}` : idea.donde));
    cabeza.append(textos);
    tarjeta.append(cabeza);

    if (!registroId && esDeAhora(idea, franja)) {
        tarjeta.append(crear('p', 'idea__ahora', `Buena hora: ${NOMBRE_FRANJA[franja]}`));
    }

    // Abajo, en una fila: "Pista y cómo grabarlo" y el botón de la foto.
    // La pista y la toma van plegadas para que la lista no sea eterna.
    const detalle = crear('div', 'idea__detalle');
    detalle.hidden = true;
    detalle.append(crear('p', 'idea__pista', idea.pista));
    const toma = crear('p', 'idea__toma');
    toma.append(crear('strong', '', 'Para el video: '), idea.toma);
    detalle.append(toma);

    const pie = crear('div', 'idea__pie');
    const verMas = crear('button', 'idea__mas-boton', 'Pista y cómo grabarlo');
    verMas.type = 'button';
    verMas.setAttribute('aria-expanded', 'false');
    verMas.addEventListener('click', () => {
        detalle.hidden = !detalle.hidden;
        verMas.setAttribute('aria-expanded', String(!detalle.hidden));
    });
    pie.append(verMas);

    if (registroId) {
        const ver = crear('a', 'idea__hecha', '✓ Ya la tengo');
        ver.href = `#/hallazgo/${registroId}`;
        pie.append(ver);
    } else {
        // La foto la recibe cuaderno.js (data-registrar-foto)
        const boton = crear('label', 'boton boton--secundario idea__boton', 'Lo encontré');
        const entrada = crear('input', 'solo-lector');
        entrada.type = 'file';
        entrada.accept = 'image/*';
        entrada.setAttribute('capture', 'environment');
        entrada.dataset.registrarFoto = '';
        entrada.dataset.tipo = idea.tipo;
        entrada.dataset.idea = idea.id;
        boton.append(entrada);
        pie.append(boton);
    }
    tarjeta.append(detalle, pie);
    return tarjeta;
}


/* ===== EN LA SECCIÓN ===== */

const bloqueSeccion = document.querySelector('[data-ideas]');
const listaSeccion = bloqueSeccion.querySelector('[data-ideas-lista]');
const cuentaSeccion = bloqueSeccion.querySelector('[data-ideas-cuenta]');
const botonMas = bloqueSeccion.querySelector('[data-ideas-mas]');

const VISIBLES = 3;
let abiertas = false;

botonMas.addEventListener('click', () => {
    abiertas = !abiertas;
    bloqueSeccion.classList.toggle('ideas--abiertas', abiertas);
    botonMas.textContent = abiertas ? 'Ver menos' : botonMas.dataset.texto;
});

export function pintarIdeas(tipo, hallazgos) {
    const franja = franjaAhora();
    const listas = hechas(hallazgos);
    const delTipo = ordenar(IDEAS.filter((idea) => idea.tipo === tipo), listas, franja);
    const cuantasHechas = delTipo.filter((idea) => listas.has(idea.id)).length;

    bloqueSeccion.dataset.tipo = tipo;
    cuentaSeccion.textContent = `${cuantasHechas} de ${delTipo.length}`;
    listaSeccion.replaceChildren(...delTipo.map((idea, posicion) => {
        const tarjeta = tarjetaIdea(idea, listas.get(idea.id), franja);
        tarjeta.classList.toggle('idea--extra', posicion >= VISIBLES);
        return tarjeta;
    }));

    abiertas = false;
    bloqueSeccion.classList.remove('ideas--abiertas');
    botonMas.dataset.texto = `Ver todas (${delTipo.length})`;
    botonMas.textContent = botonMas.dataset.texto;
    botonMas.hidden = delTipo.length <= VISIBLES;
}


/* ===== IDEA PARA HOY (en el inicio) =====
   Una de las que me faltan y tocan a esta hora; cambia cada día y
   con "Otra idea" pasa a la siguiente. */

const bloqueHoy = document.querySelector('[data-idea-hoy]');
const cajaHoy = bloqueHoy.querySelector('[data-idea-hoy-tarjeta]');
const botonOtra = bloqueHoy.querySelector('[data-idea-otra]');

let opcionesHoy = [];
let vueltas = 0;

function pintarHoy() {
    if (!opcionesHoy.length) {
        bloqueHoy.hidden = true;
        return;
    }
    bloqueHoy.hidden = false;
    const hoy = new Date();
    const semilla = hoy.getFullYear() * 400 + hoy.getMonth() * 32 + hoy.getDate();
    const idea = opcionesHoy[(semilla + vueltas) % opcionesHoy.length];
    cajaHoy.replaceChildren(tarjetaIdea(idea, null, franjaAhora(), true));
}

botonOtra.addEventListener('click', () => {
    vueltas += 1;
    pintarHoy();
});

export function pintarIdeaDeHoy(hallazgos) {
    const franja = franjaAhora();
    const listas = hechas(hallazgos);
    const faltan = IDEAS.filter((idea) => !listas.has(idea.id));
    const deAhora = faltan.filter((idea) => esDeAhora(idea, franja) || !(idea.cuando || []).length);
    opcionesHoy = deAhora.length ? deAhora : faltan;
    pintarHoy();
}
