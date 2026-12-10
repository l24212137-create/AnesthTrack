document.addEventListener('DOMContentLoaded', async () => {
    const nombre = document.getElementById('nombreUsuario');
    const rol = document.getElementById('rolUsuario');
    const avatar = document.getElementById('userAvatar');
    const btnCerrar = document.getElementById('btnCerrarSesion');
    const menuUsuarios = document.getElementById('menuUsuarios');
    const seccionUsuarios = document.getElementById('usuarios');
    const btnAgregar = document.getElementById('btnAgregar');

    let usuarioActual;

    try {
        const respuesta = await fetch('/api/auth/sesion');

        if (!respuesta.ok) {
            window.location.href = '/login';
            return;
        }

        usuarioActual = await respuesta.json();

        nombre.textContent = `${usuarioActual.nombre} ${usuarioActual.apellido}`;
        rol.textContent = usuarioActual.rol === 'admin'
            ? 'Administrador'
            : 'Técnico';

        avatar.textContent =
            (usuarioActual.nombre[0] + usuarioActual.apellido[0]).toUpperCase();

        if (usuarioActual.rol === 'admin') {
            menuUsuarios.style.display = '';
            seccionUsuarios.style.display = '';
            await cargarUsuarios();
        } else {
            if (btnAgregar) btnAgregar.style.display = 'none';
            if (menuUsuarios) menuUsuarios.style.display = 'none';
            if (seccionUsuarios) seccionUsuarios.style.display = 'none';
        }
    } catch (error) {
        console.error(error);
        alert('No fue posible comprobar la sesión.');
    }

    btnCerrar.addEventListener('click', async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
            window.location.href = '/login';
        } catch (error) {
            alert('No fue posible cerrar la sesión.');
        }
    });

    const form = document.getElementById('formUsuario');

    if (form) {
        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            const mensaje = document.getElementById('mensajeUsuario');
            mensaje.textContent = 'Creando usuario...';

            const datos = {
                nombre: document.getElementById('nuevoNombre').value.trim(),
                apellido: document.getElementById('nuevoApellido').value.trim(),
                password: document.getElementById('nuevaPassword').value,
                rol: document.getElementById('nuevoRol').value
            };

            try {
                const respuesta = await fetch('/api/usuarios', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(datos)
                });

                const resultado = await respuesta.json();

                if (!respuesta.ok) throw new Error(resultado.error);

                mensaje.textContent = resultado.mensaje;
                form.reset();
                await cargarUsuarios();
            } catch (error) {
                mensaje.textContent = error.message;
            }
        });
    }

    async function cargarUsuarios() {
        const tabla = document.getElementById('tablaUsuarios');

        try {
            const respuesta = await fetch('/api/usuarios');
            if (!respuesta.ok) throw new Error('No fue posible consultar los usuarios.');

            const usuarios = await respuesta.json();
            tabla.replaceChildren();

            usuarios.forEach(usuario => {
                const fila = document.createElement('tr');

                const datos = [
                    usuario.nombre,
                    usuario.apellido,
                    usuario.rol === 'admin' ? 'Administrador' : 'Técnico',
                    usuario.activo ? 'Activo' : 'Inactivo'
                ];

                datos.forEach(valor => {
                    const celda = document.createElement('td');
                    celda.textContent = valor;
                    fila.appendChild(celda);
                });

                const acciones = document.createElement('td');
                const boton = document.createElement('button');

                boton.type = 'button';
                boton.className = 'btn-secondary';
                boton.textContent = usuario.activo ? 'Desactivar' : 'Activar';
                boton.disabled = usuario.id_usuario === usuarioActual.id_usuario;

                boton.addEventListener('click', async () => {
                    const confirmacion = confirm(
                        `¿Deseas ${usuario.activo ? 'desactivar' : 'activar'} esta cuenta?`
                    );

                    if (!confirmacion) return;

                    const cambio = await fetch(
                        `/api/usuarios/${usuario.id_usuario}/estado`,
                        {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ activo: !usuario.activo })
                        }
                    );

                    const resultado = await cambio.json();

                    if (!cambio.ok) {
                        alert(resultado.error);
                        return;
                    }

                    await cargarUsuarios();
                });

                acciones.appendChild(boton);
                fila.appendChild(acciones);
                tabla.appendChild(fila);
            });
        } catch (error) {
            tabla.textContent = error.message;
        }
    }
});
