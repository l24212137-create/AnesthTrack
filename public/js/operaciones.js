document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);

    async function consultar(url, opciones = {}) {
        const respuesta = await fetch(url, opciones);
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.error || 'Ocurrió un error.');
        }

        return datos;
    }

    function celda(fila, valor) {
        const td = document.createElement('td');
        td.textContent = valor == null || valor === '' ? '—' : String(valor);
        fila.appendChild(td);
        return td;
    }

    function fecha(valor) {
        if (!valor) return '—';
        return new Date(valor).toLocaleDateString('es-MX', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            timeZone: 'UTC'
        });
    }

    function equipoTexto(registro) {
        return `${registro.numero_inventario} - ${registro.fabricante} ${registro.modelo}`;
    }

    async function cargarEquipos() {
        const equipos = await consultar('/api/opciones');

        [
            'fallaEquipo',
            'mantenimientoEquipo',
            'calibracionEquipo',
            'documentoEquipo'
        ].forEach(id => {
            const select = $(id);
            if (!select) return;

            select.replaceChildren();
            const inicial = document.createElement('option');
            inicial.value = '';
            inicial.textContent = 'Selecciona un equipo';
            select.appendChild(inicial);

            equipos.forEach(equipo => {
                const opcion = document.createElement('option');
                opcion.value = equipo.id_equipo;
                opcion.textContent = equipoTexto(equipo);
                select.appendChild(opcion);
            });
        });
    }

    function mensaje(id, texto, error = false) {
        const elemento = $(id);
        if (!elemento) return;
        elemento.textContent = texto;
        elemento.style.color = error ? '#b42318' : '#23734d';
    }

    // FALLAS
    async function cargarFallas() {
        const datos = await consultar('/api/fallas');
        const tabla = $('tablaFallas');
        tabla.replaceChildren();

        if (!datos.length) {
            const fila = tabla.insertRow();
            const td = fila.insertCell();
            td.colSpan = 6;
            td.textContent = 'Todavía no hay fallas registradas.';
            return;
        }

        datos.forEach(item => {
            const fila = tabla.insertRow();
            celda(fila, fecha(item.fecha_reporte));
            celda(fila, equipoTexto(item));
            celda(fila, item.descripcion);
            celda(fila, item.nivel);

            const estado = document.createElement('select');
            ['Reportada', 'En revision', 'Resuelta'].forEach(valor => {
                const opcion = document.createElement('option');
                opcion.value = valor;
                opcion.textContent = valor === 'En revision' ? 'En revisión' : valor;
                opcion.selected = item.estado === valor;
                estado.appendChild(opcion);
            });

            const celdaEstado = fila.insertCell();
            celdaEstado.appendChild(estado);

            const celdaAccion = fila.insertCell();
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.textContent = 'Guardar estado';
            boton.addEventListener('click', async () => {
                try {
                    await consultar(`/api/fallas/${item.id_falla}/estado`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ estado: estado.value })
                    });
                    mensaje('mensajeFalla', 'Estado actualizado.');
                    await cargarFallas();
                } catch (error) {
                    mensaje('mensajeFalla', error.message, true);
                }
            });
            celdaAccion.appendChild(boton);
        });
    }

    $('formFalla').addEventListener('submit', async evento => {
        evento.preventDefault();
        try {
            await consultar('/api/fallas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id_equipo: $('fallaEquipo').value,
                    nivel: $('fallaNivel').value,
                    descripcion: $('fallaDescripcion').value
                })
            });
            $('formFalla').reset();
            mensaje('mensajeFalla', 'Falla registrada correctamente.');
            await cargarFallas();
        } catch (error) {
            mensaje('mensajeFalla', error.message, true);
        }
    });

    // MANTENIMIENTOS
    async function cargarMantenimientos() {
        const datos = await consultar('/api/mantenimientos');
        const tabla = $('tablaMantenimientos');
        tabla.replaceChildren();

        if (!datos.length) {
            const fila = tabla.insertRow();
            const td = fila.insertCell();
            td.colSpan = 7;
            td.textContent = 'Todavía no hay mantenimientos registrados.';
            return;
        }

        datos.forEach(item => {
            const fila = tabla.insertRow();
            celda(fila, fecha(item.fecha_mantenimiento));
            celda(fila, equipoTexto(item));
            celda(fila, item.tipo);
            celda(fila, item.descripcion);
            celda(fila, item.actividades_realizadas);
            celda(fila, item.resultado);
            celda(fila, item.costo == null ? '—' : `$${Number(item.costo).toFixed(2)}`);
        });
    }

    $('formMantenimiento').addEventListener('submit', async evento => {
        evento.preventDefault();
        try {
            await consultar('/api/mantenimientos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id_equipo: $('mantenimientoEquipo').value,
                    tipo: $('mantenimientoTipo').value,
                    fecha_mantenimiento: $('mantenimientoFecha').value,
                    descripcion: $('mantenimientoDescripcion').value,
                    actividades_realizadas: $('mantenimientoActividades').value,
                    resultado: $('mantenimientoResultado').value,
                    costo: $('mantenimientoCosto').value
                })
            });
            $('formMantenimiento').reset();
            mensaje('mensajeMantenimiento', 'Mantenimiento registrado correctamente.');
            await cargarMantenimientos();
        } catch (error) {
            mensaje('mensajeMantenimiento', error.message, true);
        }
    });

    // CALIBRACIONES
    async function cargarCalibraciones() {
        const datos = await consultar('/api/calibraciones');
        const tabla = $('tablaCalibraciones');
        tabla.replaceChildren();

        if (!datos.length) {
            const fila = tabla.insertRow();
            const td = fila.insertCell();
            td.colSpan = 6;
            td.textContent = 'Todavía no hay calibraciones registradas.';
            return;
        }

        datos.forEach(item => {
            const fila = tabla.insertRow();
            celda(fila, equipoTexto(item));
            celda(fila, fecha(item.fecha_calibracion));
            celda(fila, fecha(item.proxima_fecha));
            celda(fila, item.resultado);
            celda(fila, item.certificado);
            celda(fila, item.observaciones);
        });
    }

    $('formCalibracion').addEventListener('submit', async evento => {
        evento.preventDefault();
        try {
            await consultar('/api/calibraciones', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id_equipo: $('calibracionEquipo').value,
                    fecha_calibracion: $('calibracionFecha').value,
                    proxima_fecha: $('calibracionProxima').value,
                    resultado: $('calibracionResultado').value,
                    certificado: $('calibracionCertificado').value,
                    observaciones: $('calibracionObservaciones').value
                })
            });
            $('formCalibracion').reset();
            mensaje('mensajeCalibracion', 'Calibración registrada correctamente.');
            await cargarCalibraciones();
        } catch (error) {
            mensaje('mensajeCalibracion', error.message, true);
        }
    });

    // DOCUMENTOS
    async function cargarDocumentos() {
        const datos = await consultar('/api/documentos');
        const tabla = $('tablaDocumentos');
        tabla.replaceChildren();

        if (!datos.length) {
            const fila = tabla.insertRow();
            const td = fila.insertCell();
            td.colSpan = 5;
            td.textContent = 'Todavía no hay documentos cargados.';
            return;
        }

        datos.forEach(item => {
            const fila = tabla.insertRow();
            celda(fila, fecha(item.fecha_carga));
            celda(fila, equipoTexto(item));
            celda(fila, item.nombre_archivo);
            celda(fila, item.tipo_archivo);

            const td = fila.insertCell();
            const enlace = document.createElement('a');
            enlace.href = `/uploads/${encodeURIComponent(item.ruta_archivo)}`;
            enlace.textContent = 'Abrir archivo';
            enlace.target = '_blank';
            enlace.rel = 'noopener noreferrer';
            td.appendChild(enlace);
        });
    }

    $('formDocumento').addEventListener('submit', async evento => {
        evento.preventDefault();
        try {
            const datos = new FormData();
            datos.append('id_equipo', $('documentoEquipo').value);
            datos.append('archivo', $('documentoArchivo').files[0]);

            await consultar('/api/documentos', {
                method: 'POST',
                body: datos
            });

            $('formDocumento').reset();
            mensaje('mensajeDocumento', 'Documento cargado correctamente.');
            await cargarDocumentos();
        } catch (error) {
            mensaje('mensajeDocumento', error.message, true);
        }
    });

    // CARGA INICIAL
    async function iniciar() {
        try {
            await cargarEquipos();
            await Promise.all([
                cargarFallas(),
                cargarMantenimientos(),
                cargarCalibraciones(),
                cargarDocumentos()
            ]);
        } catch (error) {
            console.error(error);
            alert(`No se pudieron cargar los módulos: ${error.message}`);
        }
    }

    iniciar();
});
