/* ===== RECONOCER UN HALLAZGO =====
   POST /reconocer: el cuaderno manda una foto y lo que Esteban cree
   que es. Devuelve una ficha para aprender, en español.

   1. Si es planta y hay llave de Pl@ntNet, Pl@ntNet dice qué especies
      se parecen (es muy bueno con plantas y gratis hasta 500 al día).
   2. Claude mira la foto (y lo que dijo Pl@ntNet) y arma la ficha:
      nombre, cómo reconocerla, dato curioso, si es nativa, cuidados…
   Si falta la llave de Claude pero hay Pl@ntNet, la ficha sale de
   Pl@ntNet + el resumen de Wikipedia (solo plantas).

   Secrets (ver INSTALAR.md): ANTHROPIC_API_KEY, PLANTNET_KEY */

import Anthropic from '@anthropic-ai/sdk';


/* ===== LÍMITES ===== */

const MAX_BYTES_FOTO = 4 * 1024 * 1024;
const MAX_FOTOS = 5;

// Las partes de la planta, como las llama Pl@ntNet
const PARTES = {
    hoja: 'leaf',
    flor: 'flower',
    fruto: 'fruit',
    tallo: 'bark',
    planta: 'habit'
};

const NOMBRE_PARTE = {
    hoja: 'la hoja',
    flor: 'la flor',
    fruto: 'el fruto',
    tallo: 'el tallo o la corteza',
    planta: 'la planta entera'
};
const FORMATOS = ['image/webp', 'image/jpeg', 'image/png'];
const TIPOS = ['planta', 'animal', 'lugar', 'curiosa'];
const MODELO = 'claude-opus-5-5';


/* ===== LA FICHA =====
   Claude tiene que contestar exactamente con esta forma. */

const FORMA_FICHA = {
    type: 'object',
    properties: {
        encontrado: {
            type: 'boolean',
            description: 'false si en la foto no se alcanza a ver qué es'
        },
        nombre: { type: 'string', description: 'Nombre común como se dice en el Valle del Cauca' },
        cientifico: { type: 'string', description: 'Nombre científico; vacío si no aplica (un lugar, un objeto)' },
        familia: { type: 'string' },
        seguridad: { type: 'string', enum: ['alta', 'media', 'baja'] },
        porQue: { type: 'string', description: 'Qué se ve en la foto que lo delata (1 o 2 frases)' },
        pistas: {
            type: 'array',
            items: { type: 'string' },
            description: 'De 2 a 3 pistas cortas para reconocerla la próxima vez sin ayuda'
        },
        datoCurioso: { type: 'string', description: 'Un dato curioso, cierto y corto' },
        origen: { type: 'string', enum: ['nativa', 'introducida', 'no aplica', 'no se sabe'] },
        cuidado: { type: 'string', description: 'Si es venenosa, pica, muerde o está amenazada; vacío si nada' },
        otrasOpciones: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    nombre: { type: 'string' },
                    cientifico: { type: 'string' },
                    diferencia: { type: 'string', description: 'Cómo distinguirla de la elegida' }
                },
                required: ['nombre', 'cientifico', 'diferencia'],
                additionalProperties: false
            },
            description: 'Hasta 2 parecidas con las que se puede confundir'
        },
        sobreSuAdivinanza: {
            type: 'string',
            description: 'Comentario a lo que la persona creía: si acertó, si estuvo cerca y por qué. Vacío si no adivinó.'
        }
    },
    required: [
        'encontrado', 'nombre', 'cientifico', 'familia', 'seguridad', 'porQue', 'pistas',
        'datoCurioso', 'origen', 'cuidado', 'otrasOpciones', 'sobreSuAdivinanza'
    ],
    additionalProperties: false
};

const INSTRUCCIONES = `Usted ayuda a una persona a aprender a reconocer lo que se encuentra caminando por Yotoco, en el Valle del Cauca, Colombia (bosque seco y bosque andino bajo, unos 1.000 a 1.700 m).

Mire la foto y diga qué es. Escriba en español de Colombia, tratándolo de "usted", corto y claro, como un amigo que sabe de naturaleza.

- Si le pasan candidatos de Pl@ntNet, úselos como pista, pero decida usted mirando la foto.
- Prefiera especies que sí se dan en esa zona. Si no está seguro, baje la "seguridad" y diga en "porQue" qué foto ayudaría (la hoja de cerca, la flor, el tronco).
- Las pistas son para que la próxima vez la reconozca solo: forma de la hoja, color, olor, dónde crece, cómo se mueve, el canto.
- El dato curioso tiene que ser cierto. Si no sabe uno seguro, cuente para qué la usa la gente de la región o qué animales la visitan.
- Si la persona dijo qué creía que era, en "sobreSuAdivinanza" dígale si acertó o qué tan cerca estuvo, con ánimo y sin regañar.
- Si en la foto no se alcanza a ver qué es, ponga encontrado=false y en "porQue" diga qué foto tomar.`;


/* ===== AYUDANTES ===== */

function falla(mensaje, estado = 400) {
    const error = new Error(mensaje);
    error.estado = estado;
    return error;
}

function texto(valor, largo) {
    return typeof valor === 'string' ? valor.trim().slice(0, largo) : '';
}

function bytesDe(base64) {
    const binario = atob(base64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) {
        bytes[i] = binario.charCodeAt(i);
    }
    return bytes;
}


/* ===== PL@NTNET =====
   Recibe hasta 5 fotos, cada una con su parte (hoja, flor…): con
   varias partes acierta mucho más. Devuelve hasta 3 especies con
   qué tanto se parecen (0 a 1). */

async function preguntarAPlantNet(fotos, llave) {
    const formulario = new FormData();
    fotos.forEach((cada, posicion) => {
        formulario.append('images', new Blob([cada.bytes], { type: cada.formato }), `foto-${posicion}`);
        formulario.append('organs', PARTES[cada.parte] || 'auto');
    });

    const direccion = new URL('https://my-api.plantnet.org/v2/identify/all');
    direccion.searchParams.set('api-key', llave);
    direccion.searchParams.set('lang', 'es');
    direccion.searchParams.set('nb-results', '3');

    const respuesta = await fetch(direccion, { method: 'POST', body: formulario });

    // 404 = Pl@ntNet no ve ninguna planta en la foto
    if (respuesta.status === 404) {
        return [];
    }
    if (!respuesta.ok) {
        throw new Error(`Pl@ntNet respondió ${respuesta.status}`);
    }

    const datos = await respuesta.json();
    return (datos.results || []).slice(0, 3).map((cada) => ({
        cientifico: cada.species?.scientificNameWithoutAuthor || '',
        comunes: (cada.species?.commonNames || []).slice(0, 3),
        familia: cada.species?.family?.scientificNameWithoutAuthor || '',
        parecido: Math.round((cada.score || 0) * 100)
    }));
}

/* ===== SIN CLAUDE: PL@NTNET + WIKIPEDIA =====
   Mientras no haya llave de Claude, la ficha se arma con lo que dice
   Pl@ntNet, el resumen de Wikipedia en español (gratis, sin llave) y
   una comparación sencilla con lo que él adivinó. */

// "Guayacán" → "guayacan" (sin tildes, minúsculas, sin "un", "el"…)
function normalizar(valor) {
    return String(valor || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\b(un|una|el|la|los|las|de|del)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function nombresDe(candidato) {
    return [candidato.cientifico, ...candidato.comunes].map(normalizar).filter(Boolean);
}

// ¿Lo que adivinó se parece al nombre? (en cualquiera de los dos sentidos)
function coincide(adivinanza, nombres) {
    return nombres.some((nombre) => nombre.includes(adivinanza) || adivinanza.includes(nombre));
}

function comentarAdivinanza(adivinanzaOriginal, candidatos) {
    const adivinanza = normalizar(adivinanzaOriginal);
    if (!adivinanza) {
        return '';
    }
    const [primero, ...otros] = candidatos;
    const nombre = primero.comunes[0] || primero.cientifico;

    // Mismo género (la primera palabra del científico)
    const genero = normalizar(primero.cientifico.split(' ')[0]);
    if (adivinanza === genero) {
        return `¡Bien! Le atinó al género (${primero.cientifico.split(' ')[0]}). La especie es ${primero.cientifico}: ${nombre}.`;
    }
    if (coincide(adivinanza, nombresDe(primero))) {
        return `¡Le atinó! Es ${nombre}.`;
    }

    // Lo que dijo es otra de las que Pl@ntNet consideró
    const otra = otros.find((cada) => coincide(adivinanza, nombresDe(cada)));
    if (otra) {
        return `Pl@ntNet también pensó en ${otra.comunes[0] || otra.cientifico} (${otra.parecido} %), pero se parece más a ${nombre}.`;
    }

    const palabras = adivinanza.split(' ').filter((palabra) => palabra.length > 3);
    const compartida = palabras.find((palabra) => nombresDe(primero).some((cada) => cada.includes(palabra)));
    if (adivinanza.includes(genero) || compartida) {
        return `Estuvo cerca: es ${nombre}. Es pariente de lo que usted pensó.`;
    }

    return `No era «${adivinanzaOriginal.trim()}»: es ${nombre}. Mírele las pistas para la próxima.`;
}

// Primeras frases del artículo de Wikipedia en español (o '' si no hay)
// Devuelve { sobre, dato }: el resumen corto y, aparte, la frase más
// curiosa (usos, récords, quién la poliniza…) para el dato curioso
const PALABRAS_CURIOSAS = /(utiliza|se usa|usos?\b|medicin|comestible|madera|s[ií]mbolo|nacional|poliniz|colibr|aves|murci[eé]lago|florece|alcanza|puede llegar|tradicional|ven[eé]n|t[oó]xic|aceite|ritual|leyenda|nombre viene|significa)/i;

async function resumenDeWikipedia(cientifico) {
    const vacio = { sobre: '', dato: '' };
    if (!cientifico) {
        return vacio;
    }
    const titulo = encodeURIComponent(cientifico.replace(/ /g, '_'));

    try {
        const respuesta = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${titulo}`, {
            headers: { 'Api-User-Agent': 'LibretaDeCampo/1.0 (cuaderno personal)' }
        });
        if (!respuesta.ok) {
            return vacio;
        }
        const datos = await respuesta.json();
        if (datos.type !== 'standard' || !datos.extract) {
            return vacio;
        }
        // Frases: se corta solo en punto + espacio + mayúscula, para no
        // partir abreviaturas como "m s. n. m."
        const frases = datos.extract.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/).map((cada) => cada.trim());

        // El dato: la primera frase curiosa después de la primera (la
        // primera siempre es "X es una especie de…"). Sin las que dependen
        // de la anterior ("En este último país…"), que solas no se entienden.
        const sueltaSola = (frase) => !/^(en\s+)?(este|esta|estos|estas|ese|esa|dicho|dicha|ello)\b/i.test(frase);
        const posicion = frases.findIndex((frase, i) => i > 0 && PALABRAS_CURIOSAS.test(frase) && sueltaSola(frase));
        const dato = posicion > 0 ? frases[posicion] : '';
        const resto = frases.filter((_, i) => i !== posicion);

        return {
            sobre: resto.slice(0, 3).join(' ').slice(0, 600),
            // Si es muy larga, se corta en la última coma
            dato: dato.length > 300 ? `${dato.slice(0, dato.lastIndexOf(',', 300))}.` : dato
        };
    } catch (error) {
        return vacio;
    }
}

async function fichaDePlantNet(candidatos, adivinanza) {
    const [primero, ...otros] = candidatos;
    if (!primero) {
        return null;
    }

    const pistas = [];
    if (primero.familia) {
        pistas.push(`Es de la familia ${primero.familia}: mire qué tiene en común con otras de esa familia que ya conozca.`);
    }
    if (primero.comunes.length > 1) {
        pistas.push(`También le dicen: ${primero.comunes.slice(1).join(', ')}.`);
    }

    const wikipedia = await resumenDeWikipedia(primero.cientifico);

    return {
        encontrado: true,
        nombre: primero.comunes[0] || primero.cientifico,
        cientifico: primero.cientifico,
        familia: primero.familia,
        seguridad: primero.parecido >= 60 ? 'alta' : primero.parecido >= 25 ? 'media' : 'baja',
        porQue: primero.parecido >= 25
            ? `Pl@ntNet dice que se parece en un ${primero.parecido} %.`
            : `Pl@ntNet no está muy seguro (${primero.parecido} %). Tome la hoja o la flor de cerca y pruebe otra vez.`,
        pistas,
        sobre: wikipedia.sobre,
        datoCurioso: wikipedia.dato,
        origen: 'no se sabe',
        cuidado: '',
        otrasOpciones: otros.map((cada) => ({
            nombre: cada.comunes[0] || cada.cientifico,
            cientifico: cada.cientifico,
            diferencia: `Pl@ntNet dice que se parece en un ${cada.parecido} %.`
        })),
        sobreSuAdivinanza: comentarAdivinanza(adivinanza, candidatos)
    };
}


/* ===== CLAUDE ===== */

async function preguntarAClaude(pedido, candidatos, llave) {
    const cliente = new Anthropic({ apiKey: llave });

    const contexto = [
        `Tipo de hallazgo: ${pedido.tipo}.`,
        pedido.fecha ? `Fecha: ${pedido.fecha}.` : '',
        pedido.nota ? `Lo que anotó: "${pedido.nota}".` : '',
        pedido.adivinanza ? `Cree que es: "${pedido.adivinanza}".` : 'No adivinó qué es.',
        candidatos.length
            ? `Candidatos de Pl@ntNet: ${candidatos.map((cada) => `${cada.cientifico} (${cada.comunes.join(', ') || 'sin nombre común'}) ${cada.parecido} %`).join('; ')}.`
            : ''
    ].filter(Boolean).join('\n');

    const respuesta = await cliente.beta.messages.create({
        model: MODELO,
        max_tokens: 8000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
            effort: 'medium',
            format: { type: 'json_schema', schema: FORMA_FICHA }
        },
        system: INSTRUCCIONES,
        messages: [{
            role: 'user',
            content: [
                ...pedido.fotos.flatMap((cada, posicion) => [
                    { type: 'text', text: `Foto ${posicion + 1}: ${NOMBRE_PARTE[cada.parte] || 'sin decir qué parte'}.` },
                    { type: 'image', source: { type: 'base64', media_type: cada.formato, data: cada.base64 } }
                ]),
                { type: 'text', text: contexto }
            ]
        }]
    });

    if (respuesta.stop_reason === 'refusal') {
        throw falla('No pude reconocer esta foto. Pruebe con otra.', 422);
    }
    if (respuesta.stop_reason === 'max_tokens') {
        throw falla('La respuesta salió muy larga. Intente otra vez.', 502);
    }

    const textoJson = respuesta.content
        .filter((bloque) => bloque.type === 'text')
        .map((bloque) => bloque.text)
        .join('');
    return JSON.parse(textoJson);
}


/* ===== ENTRADA ===== */

export async function reconocer(datos, entorno) {
    if (!entorno.ANTHROPIC_API_KEY && !entorno.PLANTNET_KEY) {
        throw falla('Al servidor le faltan las llaves para reconocer (ver INSTALAR.md).', 503);
    }

    // Varias fotos: [{ foto, formato, parte }]. Una sola (versión
    // anterior del cuaderno): { foto, formato }.
    const llegaron = Array.isArray(datos.fotos)
        ? datos.fotos
        : [{ foto: datos.foto, formato: datos.formato, parte: '' }];

    const fotos = llegaron.slice(0, MAX_FOTOS).map((cada) => {
        const formato = FORMATOS.includes(cada?.formato) ? cada.formato : '';
        const base64 = typeof cada?.foto === 'string' ? cada.foto : '';
        if (!formato || !base64) {
            throw falla('Falta la foto');
        }
        let bytes;
        try {
            bytes = bytesDe(base64);
        } catch (error) {
            throw falla('La foto llegó dañada');
        }
        if (bytes.length > MAX_BYTES_FOTO) {
            throw falla('La foto es muy pesada');
        }
        return { formato, base64, bytes, parte: PARTES[cada.parte] ? cada.parte : '' };
    });

    if (!fotos.length) {
        throw falla('Falta la foto');
    }

    const pedido = {
        tipo: TIPOS.includes(datos.tipo) ? datos.tipo : 'curiosa',
        fotos,
        adivinanza: texto(datos.adivinanza, 80),
        nota: texto(datos.nota, 300),
        fecha: texto(datos.fecha, 10)
    };

    // Pl@ntNet solo para plantas; si falla, se sigue sin él
    let candidatos = [];
    if (pedido.tipo === 'planta' && entorno.PLANTNET_KEY) {
        try {
            candidatos = await preguntarAPlantNet(fotos, entorno.PLANTNET_KEY);
        } catch (error) {
            candidatos = [];
        }
    }

    if (!entorno.ANTHROPIC_API_KEY) {
        if (pedido.tipo !== 'planta') {
            throw falla('Por ahora solo se reconocen plantas. Para animales y cosas falta la llave de Claude.', 422);
        }
        const ficha = await fichaDePlantNet(candidatos, pedido.adivinanza);
        if (!ficha) {
            throw falla('Pl@ntNet no vio una planta. Tome la hoja o la flor de cerca y pruebe otra vez.', 422);
        }
        return { ficha, fuente: ficha.sobre ? 'plantnet+wikipedia' : 'plantnet' };
    }

    try {
        const ficha = await preguntarAClaude(pedido, candidatos, entorno.ANTHROPIC_API_KEY);
        return { ficha, fuente: candidatos.length ? 'plantnet+claude' : 'claude' };
    } catch (error) {
        // Los errores de Claude, dichos en cristiano
        if (error instanceof Anthropic.AuthenticationError) {
            throw falla('La llave de Claude no sirve. Revísela (INSTALAR.md).', 503);
        }
        if (error instanceof Anthropic.RateLimitError) {
            throw falla('Claude está ocupado. Intente en un minuto.', 503);
        }
        if (error instanceof Anthropic.APIError) {
            throw falla('Claude no respondió. Intente otra vez.', 502);
        }
        throw error;
    }
}
