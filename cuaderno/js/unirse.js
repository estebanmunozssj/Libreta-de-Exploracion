/* ===== UNIRSE A LA LIGA =====
   La página que va en la bio y en los videos. Mira desde dónde la
   abrieron y muestra solo el paso de instalar que sirve en ese celular.
   unirse.html?liga=ABC234 sirve también para las ligas de amigos. */

'use strict';

const LIGA_PUBLICA = 'YOTOCO';
const NOMBRES_PUBLICAS = { YOTOCO: 'Yotoco' };
const LLAVE_PENDIENTE = 'cuaderno-liga-pendiente';


/* ===== 1. QUÉ LIGA ===== */

const pedido = (new URL(location.href).searchParams.get('liga') || '').trim().toUpperCase();
const codigo = /^[A-Z0-9]{6}$/.test(pedido) ? pedido : LIGA_PUBLICA;
const esPublica = codigo in NOMBRES_PUBLICAS;

document.querySelector('[data-unirse-codigo]').textContent = codigo;
document.querySelector('[data-abrir]').href = `./?liga=${codigo}`;

// Una liga de amigos: otro título y otro paso 2
if (!esPublica) {
    const titulo = document.querySelector('[data-unirse-titulo]');
    titulo.textContent = 'Lo invitaron a una ';
    const resalte = document.createElement('span');
    resalte.className = 'unirse__resalte';
    resalte.textContent = 'liga';
    titulo.append(resalte);
    document.title = 'Lo invitaron a una liga · Bitácora';

    // Lo del video es solo de la liga del canal
    document.querySelector('[data-unirse-lema]').textContent =
        'Salga, tómele foto a plantas, animales y misterios, y sume puntos. Cada lunes empieza de cero y gana el que más explore.';

    const entrar = document.querySelector('[data-paso-entrar]');
    entrar.textContent = '';
    entrar.append('En el inicio toque ', negrita('Tengo un código'), ', escriba ', negrita(codigo), ' y su apodo.');
}

function negrita(texto) {
    const elemento = document.createElement('strong');
    elemento.textContent = texto;
    return elemento;
}


/* ===== 2. DESDE DÓNDE LA ABRIERON ===== */

const agente = navigator.userAgent;
const yaInstalada = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIphone = /iPhone|iPad|iPod/.test(agente);
const esAndroid = /Android/.test(agente);

// TikTok, Instagram y Facebook abren los enlaces en su propio navegador,
// y desde ahí no se puede instalar nada
const APPS = [
    [/musical_ly|TikTok|BytedanceWebview/i, 'TikTok'],
    [/Instagram/i, 'Instagram'],
    [/FBAN|FBAV|FB_IAB/i, 'Facebook']
];
const dentroDe = APPS.find(([patron]) => patron.test(agente));

function mostrarCaso(nombre) {
    document.querySelectorAll('[data-caso]').forEach((caso) => {
        caso.hidden = caso.dataset.caso !== nombre;
    });
}

if (yaInstalada) {
    mostrarCaso('instalada');
} else if (dentroDe) {
    mostrarCaso('dentro-de-app');
    document.querySelector('[data-app-nombre]').textContent = dentroDe[1];
} else if (esIphone) {
    mostrarCaso('iphone');
} else if (esAndroid) {
    mostrarCaso('android');
} else {
    mostrarCaso('otro');
}

// En Android la app instalada comparte lo guardado con Chrome: se deja
// el código para que, al abrirla por primera vez, pregunte por la liga.
// (En iPhone no se comparte: allá se toca el botón de la liga.)
try {
    localStorage.setItem(LLAVE_PENDIENTE, codigo);
} catch (error) {
    // Navegación privada: no pasa nada, el botón de abajo igual sirve
}


/* ===== 3. INSTALAR EN ANDROID ===== */

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
}

const botonInstalar = document.querySelector('[data-instalar]');
let pedidoInstalar = null;

// Hasta que Chrome diga que se puede, el botón espera
botonInstalar.disabled = true;

window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    pedidoInstalar = evento;
    botonInstalar.disabled = false;
});

botonInstalar.addEventListener('click', async () => {
    if (!pedidoInstalar) {
        avisar('En el menú ⋮ de Chrome elija «Instalar app»');
        return;
    }
    pedidoInstalar.prompt();
    const { outcome } = await pedidoInstalar.userChoice;
    pedidoInstalar = null;
    if (outcome === 'accepted') {
        mostrarCaso('instalada');
    }
});

// Si Chrome nunca avisa (ya instalada o no se puede), a los 4 s el botón
// explica cómo hacerlo a mano
setTimeout(() => {
    botonInstalar.disabled = false;
}, 4000);

window.addEventListener('appinstalled', () => mostrarCaso('instalada'));


/* ===== 4. COPIAR EL ENLACE ===== */

const aviso = document.querySelector('[data-aviso]');
let temporizador = null;

function avisar(texto) {
    aviso.textContent = texto;
    aviso.classList.add('esta-visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(() => aviso.classList.remove('esta-visible'), 2600);
}

document.querySelector('[data-copiar]').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(location.href);
        avisar('Enlace copiado: péguelo en Safari o Chrome');
    } catch (error) {
        avisar('Mantenga el dedo sobre la dirección para copiarla');
    }
});
