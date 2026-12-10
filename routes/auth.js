const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');

const router = express.Router();

// Registrar usuario
router.post('/registro', async (req, res) => {
    try {
        const { nombre, apellido, password, clave_rol } = req.body;

        if (!nombre || !apellido || !password || !clave_rol) {
            return res.status(400).json({
                error: 'Completa todos los campos.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: 'La contraseña debe tener al menos 8 caracteres.'
            });
        }

        let rol;

        if (clave_rol === process.env.ADMIN_ROLE_KEY) {
            rol = 'admin';
        } else if (clave_rol === process.env.TECH_ROLE_KEY) {
            rol = 'tecnico';
        } else {
            return res.status(400).json({
                error: 'La clave de rol no es válida.'
            });
        }

        const hash = await bcrypt.hash(password, 12);

        const [resultado] = await db.query(`
            INSERT INTO usuarios (nombre, apellido, password_hash, rol)
            VALUES (?, ?, ?, ?)
        `, [
            nombre.trim(),
            apellido.trim(),
            hash,
            rol
        ]);

        res.status(201).json({
            mensaje: 'Usuario registrado correctamente.',
            id_usuario: resultado.insertId
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'No fue posible registrar el usuario.'
        });
    }
});

// Iniciar sesión
router.post('/login', async (req, res) => {
    try {
        const { nombre, apellido, password } = req.body;

        if (!nombre || !apellido || !password) {
            return res.status(400).json({
                error: 'Completa todos los campos.'
            });
        }

        const [usuarios] = await db.query(`
            SELECT id_usuario, nombre, apellido, password_hash, rol
            FROM usuarios
            WHERE nombre = ? AND apellido = ? AND activo = TRUE
            LIMIT 1
        `, [nombre.trim(), apellido.trim()]);

        if (!usuarios.length) {
            return res.status(401).json({
                error: 'Nombre, apellido o contraseña incorrectos.'
            });
        }

        const usuario = usuarios[0];
        const coincide = await bcrypt.compare(
            password,
            usuario.password_hash
        );

        if (!coincide) {
            return res.status(401).json({
                error: 'Nombre, apellido o contraseña incorrectos.'
            });
        }

        req.session.usuario = {
            id_usuario: usuario.id_usuario,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            rol: usuario.rol
        };

        req.session.save((error) => {
            if (error) {
                console.error('Error al guardar la sesión:', error);
                return res.status(500).json({
                    error: 'No fue posible guardar la sesión.'
                });
            }

            res.json({
                mensaje: 'Sesión iniciada correctamente.',
                usuario: req.session.usuario
            });
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'No fue posible iniciar sesión.'
        });
    }
});

// Consultar sesión actual
router.get('/sesion', (req, res) => {
    if (!req.session.usuario) {
        return res.status(401).json({
            error: 'No hay una sesión activa.'
        });
    }

    res.json(req.session.usuario);
});

// Cerrar sesión
router.post('/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                error: 'No fue posible cerrar la sesión.'
            });
        }

        res.clearCookie('connect.sid');

        res.json({
            mensaje: 'Sesión cerrada correctamente.'
        });
    });
});

module.exports = router;
