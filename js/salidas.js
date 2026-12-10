/* ===== SALIDAS: CUÁNTO FALTA =====
   Lee la fecha de cada salida (data-fecha="AAAA-MM-DD") y escribe
   si es próxima, si es hoy o si ya pasó. Sin JS se ve igual la fecha. */

(function () {
    const UN_DIA = 24 * 60 * 60 * 1000;

    // Fecha de hoy a medianoche, en la hora del celular
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    document.querySelectorAll('.salida[data-fecha]').forEach((salida) => {
        const [anio, mes, dia] = salida.dataset.fecha.split('-').map(Number);
        const fecha = new Date(anio, mes - 1, dia);
        const dias = Math.round((fecha - hoy) / UN_DIA);

        const estado = salida.querySelector('[data-estado]');
        const cuenta = salida.querySelector('[data-cuenta]');

        let textoEstado;
        let textoCuenta;

        if (dias > 1) {
            textoEstado = 'Próxima';
            textoCuenta = `Faltan ${dias} días`;
        } else if (dias === 1) {
            textoEstado = 'Próxima';
            textoCuenta = 'Es mañana';
        } else if (dias === 0) {
            textoEstado = 'Hoy';
            textoCuenta = 'Hoy salgo a caminar';
        } else {
            textoEstado = 'Hecha';
            textoCuenta = dias === -1 ? 'Fue ayer' : `Fue hace ${-dias} días`;
        }

        if (estado) {
            estado.textContent = textoEstado;
            estado.dataset.estado = textoEstado === 'Hecha' ? 'hecha' : '';
        }

        if (cuenta) {
            cuenta.textContent = textoCuenta;
            cuenta.hidden = false;
        }
    });
}());
