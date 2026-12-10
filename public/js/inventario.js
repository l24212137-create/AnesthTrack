const formulario = document.getElementById('formEquipo');
const tabla = document.getElementById('tablaEquipos');
const mensaje = document.getElementById('mensajeInventario');
const modal = document.getElementById('modalEquipo');

const tituloModal = document.getElementById('tituloModalEquipo');
const btnGuardar = document.getElementById('btnGuardarEquipo');

let esAdmin = false;
let equipoEditando = null;

async function cargarEquipos() {
    try {
        const url = esAdmin
            ? '/api/equipos?incluirInactivos=1'
            : '/api/equipos';

        const respuesta = await fetch(url);

        if (!respuesta.ok) {
            throw new Error('Error al consultar equipos');
        }

        const equipos = await respuesta.json();
        const activos = equipos.filter(e => Number(e.activo) === 1);

        document.getElementById('totalEquipos').textContent = activos.length;
        document.getElementById('disponibles').textContent =
            activos.filter(e => e.estado === 'Disponible').length;
        document.getElementById('mantenimiento').textContent =
            activos.filter(e => e.estado === 'En mantenimiento').length;
        document.getElementById('fueraServicio').textContent =
            activos.filter(e => e.estado === 'Fuera de servicio').length;

        tabla.replaceChildren();

        if (equipos.length === 0) {
            const fila = document.createElement('tr');
            const celda = document.createElement('td');
            celda.colSpan = 7;
            celda.textContent = 'Todavía no hay equipos registrados.';
            fila.appendChild(celda);
            tabla.appendChild(fila);
            return;
        }

        equipos.forEach(equipo => {
            const fila = document.createElement('tr');

            const valores = [
                equipo.numero_inventario,
                equipo.fabricante,
                equipo.modelo,
                equipo.numero_serie,
                equipo.area || 'Sin asignar',
                Number(equipo.activo) === 1
                    ? equipo.estado
                    : 'Dado de baja'
            ];

            valores.forEach(valor => {
                const celda = document.createElement('td');
                celda.textContent = valor ?? '';
                fila.appendChild(celda);
            });

            const acciones = document.createElement('td');

            if (esAdmin) {
                if (Number(equipo.activo) === 1) {
                    const btnEditar = document.createElement('button');
                    btnEditar.type = 'button';
                    btnEditar.className = 'btn-secondary';
                    btnEditar.textContent = 'Editar';
                    btnEditar.addEventListener('click', () => editarEquipo(equipo));

                    const btnBaja = document.createElement('button');
                    btnBaja.type = 'button';
                    btnBaja.className = 'btn-eliminar';
                    btnBaja.textContent = 'Dar de baja';
                    btnBaja.addEventListener('click', () => cambiarEstadoEquipo(equipo.id_equipo, 0));

                    acciones.append(btnEditar, btnBaja);
                } else {
                    const btnReactivar = document.createElement('button');
                    btnReactivar.type = 'button';
                    btnReactivar.className = 'btn-primary';
                    btnReactivar.textContent = 'Reactivar';
                    btnReactivar.addEventListener('click', () => cambiarEstadoEquipo(equipo.id_equipo, 1));
                    acciones.appendChild(btnReactivar);
                }
            } else {
                acciones.textContent = 'Sin acciones disponibles';
            }

            fila.appendChild(acciones);
            tabla.appendChild(fila);
        });

    } catch (error) {
        console.error(error);
        mensaje.textContent = 'No se pudo cargar el inventario.';
    }
}

function abrirModal() {
    modal.hidden = false;
}

function cerrarModal() {
    modal.hidden = true;
    formulario.reset();
    equipoEditando = null;
    tituloModal.textContent = 'Registrar equipo';
    btnGuardar.textContent = 'Guardar equipo';
}

function editarEquipo(equipo) {
    equipoEditando = equipo.id_equipo;

    formulario.elements.numero_inventario.value = equipo.numero_inventario;
    formulario.elements.numero_serie.value = equipo.numero_serie;
    formulario.elements.fabricante.value = equipo.fabricante;
    formulario.elements.modelo.value = equipo.modelo;
    formulario.elements.fecha_adquisicion.value =
        equipo.fecha_adquisicion
            ? String(equipo.fecha_adquisicion).slice(0, 10)
            : '';
    formulario.elements.id_area.value = equipo.id_area ?? '';
    formulario.elements.estado.value = equipo.estado;
    formulario.elements.observaciones.value = equipo.observaciones || '';

    tituloModal.textContent = 'Editar equipo';
    btnGuardar.textContent = 'Guardar cambios';
    mensaje.textContent = '';
    abrirModal();
}

formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const datos = Object.fromEntries(new FormData(formulario).entries());

    const editando = equipoEditando !== null;
    const url = editando
        ? `/api/equipos/${equipoEditando}`
        : '/api/equipos';

    try {
        const respuesta = await fetch(url, {
            method: editando ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datos)
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            mensaje.textContent = resultado.error || 'No fue posible guardar el equipo.';
            return;
        }

        mensaje.textContent = resultado.mensaje;
        cerrarModal();
        await cargarEquipos();

    } catch (error) {
        console.error(error);
        mensaje.textContent = 'Error al comunicarse con el servidor.';
    }
});

async function cambiarEstadoEquipo(id, activo) {
    const accion = activo === 1 ? 'reactivar' : 'dar de baja';

    if (!confirm(`¿Estás seguro de que deseas ${accion} este equipo?`)) {
        return;
    }

    try {
        const respuesta = await fetch(`/api/equipos/${id}/estado`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activo })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            mensaje.textContent = resultado.error;
            return;
        }

        mensaje.textContent = resultado.mensaje;
        await cargarEquipos();

    } catch (error) {
        console.error(error);
        mensaje.textContent = 'No se pudo cambiar el estado del equipo.';
    }
}

document.getElementById('btnAgregar').addEventListener('click', () => {
    formulario.reset();
    equipoEditando = null;
    tituloModal.textContent = 'Registrar equipo';
    btnGuardar.textContent = 'Guardar equipo';
    mensaje.textContent = '';
    abrirModal();
});

document.getElementById('btnCerrar').addEventListener('click', cerrarModal);

async function iniciarInventario() {
    try {
        const respuesta = await fetch('/api/auth/sesion');

        if (!respuesta.ok) {
            window.location.href = '/login';
            return;
        }

        const usuario = await respuesta.json();
        esAdmin = usuario.rol === 'admin';

        await cargarEquipos();

    } catch (error) {
        console.error(error);
        mensaje.textContent = 'No se pudo verificar la sesión.';
    }
}

iniciarInventario();
