/* ===== RECONOCER UN HALLAZGO =====
   POST /reconocer: el cuaderno manda una foto y lo que Esteban cree
   que es. Devuelve una ficha para aprender, en español.

   1. Si es planta y hay llave de Pl@ntNet, Pl@ntNet dice qué especies
      se parecen (es muy bueno con plantas y gratis hasta 500 al día).
   2. Claude mira la foto (y lo que dijo Pl@ntNet) y arma la ficha:
      nombre, cómo reconocerla, dato curioso, si es nativa, cuidados…
   Si falta la llave de Claude pero hay Pl@ntNet, sale una ficha corta.

   Secrets (ver INSTALAR.md): ANTHROPIC_API_KEY, PLANTNET_KEY */

import Anthropic from '@anthropic-ai/sdk';


/* ===== LÍMITES ===== */

const MAX_BYTES_FOTO = 4 * 1024 * 1024;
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
            description: 'Comentario a lo que él creía: si acertó, si estuvo cerca y por qué. Vacío si no adivinó.'
        }
    },
    required: [
        'encontrado', 'nombre', 'cientifico', 'familia', 'seguridad', 'porQue', 'pistas',
        'datoCurioso', 'origen', 'cuidado', 'otrasOpciones', 'sobreSuAdivinanza'
    ],
    additionalProperties: false
};

const INSTRUCCIONES = `Usted ayuda a Esteban a aprender a reconocer lo que se encuentra caminando por Yotoco, en el Valle del Cauca, Colombia (bosque seco y bosque andino bajo, unos 1.000 a 1.700 m).

Mire la foto y diga qué es. Escriba en español de Colombia, tratándolo de "usted", corto y claro, como un amigo que sabe de naturaleza.

- Si le pasan candidatos de Pl@ntNet, úselos como pista, pero decida usted mirando la foto.
- Prefiera especies que sí se dan en esa zona. Si no está seguro, baje la "seguridad" y diga en "porQue" qué foto ayudaría (la hoja de cerca, la flor, el tronco).
- Las pistas son para que la próxima vez la reconozca solo: forma de la hoja, color, olor, dónde crece, cómo se mueve, el canto.
- El dato curioso tiene que ser cierto. Si no sabe uno seguro, cuente para qué la usa la gente de la región o qué animales la visitan.
- Si él dijo qué creía que era, en "sobreSuAdivinanza" dígale si acertó o qué tan cerca estuvo, con ánimo y sin regañar.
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
   Devuelve hasta 3 especies con qué tanto se parecen (0 a 1). */

async function preguntarAPlantNet(bytes, formato, llave) {
    const formulario = new FormData();
    formulario.append('images', new Blob([bytes], { type: formato }), 'foto');
    formulario.append('organs', 'auto');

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

// Ficha corta cuando solo está Pl@ntNet
function fichaDePlantNet(candidatos) {
    const [primero, ...otros] = candidatos;
    if (!primero) {
        return null;
    }
    return {
        encontrado: true,
        nombre: primero.comunes[0] || primero.cientifico,
        cientifico: primero.cientifico,
        familia: primero.familia,
        seguridad: primero.parecido >= 60 ? 'alta' : primero.parecido >= 25 ? 'media' : 'baja',
        porQue: `Pl@ntNet dice que se parece en un ${primero.parecido} %.`,
        pistas: [],
        datoCurioso: '',
        origen: 'no se sabe',
        cuidado: '',
        otrasOpciones: otros.map((cada) => ({
            nombre: cada.comunes[0] || cada.cientifico,
            cientifico: cada.cientifico,
            diferencia: `Se parece en un ${cada.parecido} %.`
        })),
        sobreSuAdivinanza: ''
    };
}


/* ===== CLAUDE ===== */

async function preguntarAClaude(pedido, candidatos, llave) {
    const cliente = new Anthropic({ apiKey: llave });

    const contexto = [
        `Tipo de hallazgo: ${pedido.tipo}.`,
        pedido.fecha ? `Fecha: ${pedido.fecha}.` : '',
        pedido.nota ? `Lo que él anotó: "${pedido.nota}".` : '',
        pedido.adivinanza ? `Él cree que es: "${pedido.adivinanza}".` : 'Él no adivinó qué es.',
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
                { type: 'image', source: { type: 'base64', media_type: pedido.formato, data: pedido.foto } },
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

    const pedido = {
        tipo: TIPOS.includes(datos.tipo) ? datos.tipo : 'curiosa',
        formato: FORMATOS.includes(datos.formato) ? datos.formato : '',
        foto: typeof datos.foto === 'string' ? datos.foto : '',
        adivinanza: texto(datos.adivinanza, 80),
        nota: texto(datos.nota, 300),
        fecha: texto(datos.fecha, 10)
    };

    if (!pedido.formato || !pedido.foto) {
        throw falla('Falta la foto');
    }

    let bytes;
    try {
        bytes = bytesDe(pedido.foto);
    } catch (error) {
        throw falla('La foto llegó dañada');
    }
    if (bytes.length > MAX_BYTES_FOTO) {
        throw falla('La foto es muy pesada');
    }

    // Pl@ntNet solo para plantas; si falla, se sigue sin él
    let candidatos = [];
    if (pedido.tipo === 'planta' && entorno.PLANTNET_KEY) {
        try {
            candidatos = await preguntarAPlantNet(bytes, pedido.formato, entorno.PLANTNET_KEY);
        } catch (error) {
            candidatos = [];
        }
    }

    if (!entorno.ANTHROPIC_API_KEY) {
        const ficha = fichaDePlantNet(candidatos);
        if (!ficha) {
            throw falla(pedido.tipo === 'planta'
                ? 'Pl@ntNet no reconoció la planta. Tome la hoja o la flor de cerca.'
                : 'Para animales y cosas falta la llave de Claude (ver INSTALAR.md).', 422);
        }
        return { ficha, fuente: 'plantnet' };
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
