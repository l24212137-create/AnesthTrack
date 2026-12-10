document.addEventListener('DOMContentLoaded', () => {
    const formulario = document.getElementById('formVerificacion');
    const equipoSelect = document.getElementById('verificacionEquipo');
    const protocoloSelect = document.getElementById('verificacionProtocolo');
    const resultadoSelect = document.getElementById('verificacionResultado');
    const observacionesInput = document.getElementById('verificacionObservaciones');
    const tabla = document.getElementById('tablaVerificaciones');
    const mensaje = document.getElementById('mensajeVerificacion');

    async function cargarOpciones() {
        try {
            const respuesta = await fetch('/api/verificaciones/opciones');
            if (!respuesta.ok) throw new Error('No se pudieron cargar las opciones.');

            const datos = await respuesta.json();

            equipoSelect.innerHTML = '<option value="">Selecciona un equipo</option>';
            datos.equipos.forEach(equipo => {
                const opcion = document.createElement('option');
                opcion.value = equipo.id_equipo;
                opcion.textContent = `${equipo.numero_inventario} - ${equipo.fabricante} ${equipo.modelo}`;
                equipoSelect.appendChild(opcion);
            });

            protocoloSelect.innerHTML = '<option value="">Selecciona un protocolo</option>';
            datos.protocolos.forEach(protocolo => {
                const opcion = document.createElement('option');
                opcion.value = protocolo.id_protocolo;
                opcion.textContent = `${protocolo.fabricante} ${protocolo.modelo} - ${protocolo.nombre}`;
                protocoloSelect.appendChild(opcion);
            });
        } catch (error) {
            mensaje.textContent = error.message;
        }
    }

    async function cargarHistorial() {
        try {
            const respuesta = await fetch('/api/verificaciones');
            if (!respuesta.ok) throw new Error('No se pudo cargar el historial.');

            const verificaciones = await respuesta.json();
            tabla.innerHTML = '';

            if (verificaciones.length === 0) {
                tabla.innerHTML = '<tr><td colspan="6">Todavía no hay verificaciones registradas.</td></tr>';
                return;
            }

            verificaciones.forEach(verificacion => {
                const fila = document.createElement('tr');
                const fecha = new Date(verificacion.fecha_hora).toLocaleString('es-MX');

                [
                    fecha,
                    `${verificacion.numero_inventario} - ${verificacion.fabricante} ${verificacion.modelo}`,
                    verificacion.protocolo,
                    verificacion.tipo,
                    verificacion.resultado,
                    verificacion.observaciones || 'Sin observaciones'
                ].forEach(valor => {
                    const celda = document.createElement('td');
                    celda.textContent = valor;
                    fila.appendChild(celda);
                });

                tabla.appendChild(fila);
            });
        } catch (error) {
            tabla.innerHTML = `<tr><td colspan="6">${error.message}</td></tr>`;
        }
    }

    formulario.addEventListener('submit', async (evento) => {
        evento.preventDefault();
        mensaje.textContent = '';

        const datos = {
            id_equipo: equipoSelect.value,
            id_protocolo: protocoloSelect.value,
            resultado: resultadoSelect.value,
            observaciones: observacionesInput.value.trim()
        };

        try {
            const respuesta = await fetch('/api/verificaciones', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos)
            });

            const resultado = await respuesta.json();
            if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo registrar la verificación.');

            mensaje.textContent = resultado.mensaje;
            formulario.reset();
            await cargarHistorial();
        } catch (error) {
            mensaje.textContent = error.message;
        }
    });

    cargarOpciones();
    cargarHistorial();
});
