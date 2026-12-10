'use strict';

/* ===== MOVIMIENTO COMPARTIDO (inicio y hallazgos) =====
   Usa GSAP, ScrollTrigger, SplitText y Lenis (carpeta js/librerias).
   1. Scroll suave con la rueda del mouse (Lenis). En celular no:
      ahí el scroll del teléfono ya se siente bien y no se toca.
   2. Títulos que suben línea por línea al aparecer (SplitText).
   3. Fotos que se destapan como una cortina al llegar a ellas.
   4. Nombres para el cambio de página: la foto de una carta del
      inicio "viaja" hasta su ficha (View Transitions, ver estilos.css).
   Si la persona pidió menos movimiento, solo se hace el punto 4,
   y el CSS lo apaga también. */

const pideQuietud = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


/* ===== 4. NOMBRES PARA EL CAMBIO DE PÁGINA =====
   Mismo nombre en las dos páginas = el navegador anima entre ellas.
   En el inicio el nombre sale del enlace (fichas.html#iguana);
   en hallazgos, del id de la carta (id="iguana"). */

document.querySelectorAll('.carta').forEach((carta) => {
    const enlace = carta.querySelector('.carta__enlace');
    const imagen = carta.querySelector('.carta__imagen');
    const destino = enlace ? new URL(enlace.href).hash.slice(1) : '';

    if (imagen && destino) {
        imagen.style.viewTransitionName = `foto-${destino}`;
    }
});

document.querySelectorAll('.ficha').forEach((ficha) => {
    const imagen = ficha.querySelector('.ficha__imagen');

    if (imagen && ficha.id) {
        imagen.style.viewTransitionName = `foto-${ficha.id}`;
    }
});


if (window.gsap && window.ScrollTrigger && !pideQuietud) {
    gsap.registerPlugin(ScrollTrigger);


    /* ===== 1. SCROLL SUAVE (solo con mouse) ===== */

    const conMouse = window.matchMedia('(pointer: fine)').matches;

    if (window.Lenis && conMouse) {
        const altoEncabezado = document.querySelector('.encabezado')?.offsetHeight ?? 64;

        const lenis = new Lenis({
            lerp: 0.1,
            // Los enlaces #ancla también bajan suave, sin quedar bajo el menú
            anchors: { offset: -(altoEncabezado + 16) }
        });

        // Lenis y ScrollTrigger marchan con el mismo reloj
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((tiempo) => lenis.raf(tiempo * 1000));
        gsap.ticker.lagSmoothing(0);
    }


    /* ===== 2. TÍTULOS QUE SUBEN LÍNEA POR LÍNEA ===== */

    if (window.SplitText) {
        gsap.registerPlugin(SplitText);

        // Esperar las letras de Google Fonts: si no, corta mal las líneas
        document.fonts.ready.then(() => {
            document.querySelectorAll('.titulo-seccion, .coleccion__titulo, .pie__frase').forEach((titulo) => {
                SplitText.create(titulo, {
                    type: 'lines',
                    mask: 'lines',
                    autoSplit: true,
                    onSplit: (partes) => gsap.from(partes.lines, {
                        yPercent: 120,
                        rotate: 4,
                        transformOrigin: '0% 100%',
                        duration: 1.1,
                        ease: 'power4.out',
                        stagger: 0.15,
                        scrollTrigger: {
                            trigger: titulo,
                            start: 'top 88%',
                            once: true
                        }
                    })
                });
            });
        });
    }


    /* ===== 3. FOTOS QUE SE DESTAPAN =====
       Solo las que están más abajo de la pantalla al cargar:
       las que ya se ven no se esconden (no parpadean). */

    // La carta a la que se llegó con #enlace tampoco: su foto viene "viajando"
    const fotos = [...document.querySelectorAll('.carta__imagen, .foto__imagen, .ficha__imagen')]
        .filter((foto) => foto.getBoundingClientRect().top > window.innerHeight)
        .filter((foto) => !foto.closest(':target'));

    if (fotos.length) {
        gsap.set(fotos, { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.35 });

        ScrollTrigger.batch(fotos, {
            start: 'top 92%',
            once: true,
            onEnter: (lote) => gsap.to(lote, {
                clipPath: 'inset(0% 0% 0% 0%)',
                scale: 1,
                duration: 1.4,
                ease: 'expo.out',
                stagger: 0.15
            })
        });
    }

    // Cuando cargan las letras cambian las alturas: recalcular posiciones
    document.fonts.ready.then(() => ScrollTrigger.refresh());
}
