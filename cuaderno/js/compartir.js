/* ===== COMPARTIR UNA LÁMINA =====
   js/laminas.js pesa: se carga la primera vez que se toca "Compartir". */

export async function compartir(tipo, ...datos) {
    const laminas = await import('./laminas.js');
    const hacer = {
        registro: laminas.laminaRegistro,
        ruta: laminas.laminaRuta,
        medalla: laminas.laminaMedalla,
        semana: laminas.laminaSemana,
        queSera: laminas.laminaQueSera,
        album: laminas.laminaAlbum
    }[tipo];
    const nombre = {
        registro: datos[0]?.nombre || 'registro',
        ruta: datos[0]?.nombre || 'ruta',
        medalla: `medalla-${datos[0]?.nombre}`,
        semana: 'mis-misiones',
        queSera: 'que-sera',
        album: 'mi-album'
    }[tipo];
    laminas.abrirLamina(hacer, datos, laminas.nombreArchivo(nombre));
}
