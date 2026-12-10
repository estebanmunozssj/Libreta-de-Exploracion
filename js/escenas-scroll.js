'use strict';

/* ===== ESCENAS AL RITMO DEL SCROLL (solo inicio) =====
   0. Título de la portada: entra letra por letra al abrir la página.
   1. Portada en capas: el sol se hunde del todo detrás de las montañas,
      las montañas bajan, el frente se acerca y el texto se aleja.
   2. Pila de cartas (celular y tableta): cada carta llega girada, se
      endereza al pegarse arriba y, cuando la tapa la siguiente, se
      encoge, se ladea y se oscurece, como un mazo de cartas.
   3. Mapa: se queda QUIETO en pantalla (pin) mientras la ruta avanza
      con el scroll; cada pin cae cuando la ruta llega a él y el mapa
      no se suelta hasta que se vio el último punto.
   "scrub" = la animación va pegada al dedo: avanza y retrocede con él.
   Con "reducir movimiento" no se activa nada y todo se ve quieto. */

if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    const medios = gsap.matchMedia();

    medios.add({
        moverse: '(prefers-reduced-motion: no-preference)',
        pila: '(max-width: 63.99rem)'
    }, (contexto) => {
        const { moverse, pila } = contexto.conditions;

        if (!moverse) {
            return;
        }


        /* ===== 0. TÍTULO LETRA POR LETRA ===== */

        const titulo = document.querySelector('.portada__titulo');

        if (titulo && window.SplitText) {
            gsap.registerPlugin(SplitText);

            // Con las letras ya cargadas, para que corte bien las líneas
            document.fonts.ready.then(() => {
                const partes = SplitText.create(titulo, {
                    type: 'lines, chars',
                    mask: 'lines'
                });

                // El CSS lo tenía escondido para que no parpadee antes
                gsap.set(titulo, { visibility: 'visible' });

                gsap.timeline({ delay: 0.1 })
                    .from(partes.chars, {
                        yPercent: 120,
                        rotate: 12,
                        duration: 1,
                        ease: 'power4.out',
                        stagger: 0.035
                    })
                    .from('.portada .alerta, .portada__lugar, .portada__entrada', {
                        y: 24,
                        opacity: 0,
                        duration: 0.7,
                        ease: 'power3.out',
                        stagger: 0.1
                    }, 0.35);
            });
        }


        /* ===== 1. PORTADA EN CAPAS ===== */

        // Arranca cuando el dibujo está en medio de la pantalla
        // (en celular queda debajo del texto; "clamp" evita un salto al cargar)
        gsap.timeline({
            scrollTrigger: {
                trigger: '.escena',
                start: 'clamp(center center)',
                end: 'bottom top',
                scrub: true
            }
        })
            .to('.capa--lejos', { y: 200, ease: 'none' }, 0)
            .to('.capa--medio', { y: 100, ease: 'none' }, 0)
            .to('.capa--cerca', { y: 40, ease: 'none' }, 0)
            .to('.capa--frente', { scale: 1.14, transformOrigin: '50% 100%', ease: 'none' }, 0)
            .to('.capa--etiquetas', { opacity: 0, ease: 'none', duration: 0.3 }, 0);

        // El texto sube, se achica y se apaga mientras sale por arriba
        gsap.to('.portada__texto', {
            y: -140,
            scale: 0.9,
            opacity: 0,
            transformOrigin: '0% 0%',
            ease: 'none',
            scrollTrigger: {
                trigger: '.portada__texto',
                start: 'clamp(top top+=64)',
                end: 'bottom top',
                scrub: true
            }
        });


        /* ===== 2. PILA DE CARTAS ===== */

        if (pila) {
            const cartas = gsap.utils.toArray('.carta');
            const altoEncabezado = document.querySelector('.encabezado')?.offsetHeight ?? 64;

            cartas.forEach((carta, numero) => {
                // Una se ladea a la izquierda, la otra a la derecha
                const lado = numero % 2 === 0 ? -1 : 1;

                // Llega girada y algo pequeña; se endereza al pegarse arriba
                if (numero > 0) {
                    gsap.fromTo(carta, {
                        rotate: 7 * lado,
                        scale: 0.9
                    }, {
                        rotate: 0,
                        scale: 1,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: carta,
                            start: 'top bottom',
                            end: () => `top ${altoEncabezado + 24 + numero * 12}px`,
                            scrub: true
                        }
                    });
                }

                const siguiente = cartas[numero + 1];
                if (!siguiente) {
                    return;
                }

                // Cuando la siguiente la tapa: se encoge, se ladea y se apaga
                gsap.fromTo(carta, {
                    scale: 1,
                    rotate: 0,
                    filter: 'brightness(1)'
                }, {
                    scale: 0.84,
                    rotate: -3 * lado,
                    filter: 'brightness(0.35)',
                    ease: 'none',
                    // No pisar el estado inicial de la animación de llegada
                    immediateRender: false,
                    scrollTrigger: {
                        trigger: siguiente,
                        start: 'top 55%',
                        end: () => `top ${altoEncabezado + 24 + (numero + 1) * 12}px`,
                        scrub: true
                    }
                });
            });
        }


        /* ===== 3. MAPA QUIETO MIENTRAS SE DIBUJA LA RUTA ===== */

        const ruta = document.querySelector('.mapa__revelar');

        if (ruta) {
            const largo = ruta.getTotalLength();

            // ¿En qué parte de la ruta (0 a 1) está cada pin?
            function puntoEnRuta(x, y) {
                let mejor = 0;
                let menorDistancia = Infinity;

                for (let paso = 0; paso <= 200; paso += 1) {
                    const punto = ruta.getPointAtLength((largo * paso) / 200);
                    const distancia = Math.hypot(punto.x - x, punto.y - y);

                    if (distancia < menorDistancia) {
                        menorDistancia = distancia;
                        mejor = paso / 200;
                    }
                }
                return mejor;
            }

            // pin: true = el mapa se queda fijo en el centro de la pantalla
            // durante 150 % del alto de pantalla de scroll; luego se suelta
            const recorrido = gsap.timeline({
                scrollTrigger: {
                    trigger: '.mapa__figura',
                    start: 'clamp(center center)',
                    end: '+=150%',
                    pin: true,
                    anticipatePin: 1,
                    scrub: 0.6
                }
            });

            // El dibujo se acerca un poquito al arrancar
            recorrido.fromTo('.mapa__dibujo',
                { scale: 0.92 },
                { scale: 1, ease: 'power2.out', duration: 0.2 },
                0);

            recorrido.fromTo(ruta,
                { strokeDashoffset: 1 },
                { strokeDashoffset: 0, ease: 'none', duration: 1 },
                0);

            document.querySelectorAll('.pin').forEach((pin) => {
                // El pin está dentro de <g transform="translate(x y)">
                const [x, y] = pin.parentNode.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
                const momento = Math.max(0, puntoEnRuta(x, y) - 0.04);
                const tipo = [...pin.classList].find((clase) => clase.startsWith('pin--')).slice(5);

                recorrido.fromTo(pin,
                    { opacity: 0, y: -22, scale: 0.3 },
                    { opacity: 1, y: 0, scale: 1, transformOrigin: '50% 100%', ease: 'back.out(3.5)', duration: 0.08 },
                    momento);

                recorrido.fromTo(`.mapa__etiqueta--${tipo}`,
                    { opacity: 0 },
                    { opacity: 1, ease: 'none', duration: 0.05 },
                    momento + 0.04);
            });

            // Pausa al final: el mapa completo se queda un rato antes de soltarse
            recorrido.to({}, { duration: 0.3 });
        }
    });
}
