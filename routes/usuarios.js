const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');
const { requiereAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requiereAdmin);

// Consultar usuarios
router.get('/', async (req, res) => {
    try {
        const [usuarios] = await db.query(`
            SELECT id_usuario, nombre, apellido, rol, activo, fecha_registro
            FROM usuarios
            ORDER BY id_usuario DESC
        `);

        res.json(usuarios);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar usuarios.' });
    }
});

// Crear usuario
router.post('/', async (req, res) => {
    try {
        const { nombre, apellido, password, rol } = req.body;

        if (!nombre?.trim() || !apellido?.trim() || !password || !rol) {
            return res.status(400).json({
                error: 'Completa todos los campos.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: 'La contraseña debe tener al menos 8 caracteres.'
            });
        }

        if (!['admin', 'tecnico'].includes(rol)) {
            return res.status(400).json({ error: 'Rol no válido.' });
        }

        const hash = await bcrypt.hash(password, 12);

        const [resultado] = await db.query(`
            INSERT INTO usuarios (nombre, apellido, password_hash, rol)
            VALUES (?, ?, ?, ?)
        `, [nombre.trim(), apellido.trim(), hash, rol]);

        res.status(201).json({
            mensaje: 'Usuario creado correctamente.',
            id_usuario: resultado.insertId
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'No fue posible crear el usuario.' });
    }
});

// Activar o desactivar usuario
router.patch('/:id/estado', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { activo } = req.body;

        if (!Number.isInteger(id) || id <= 0 ||
            typeof activo !== 'boolean') {
            return res.status(400).json({ error: 'Datos no válidos.' });
        }

        if (id === req.session.usuario.id_usuario && !activo) {
            return res.status(400).json({
                error: 'No puedes desactivar tu propia cuenta.'
            });
        }

        const [resultado] = await db.query(
            'UPDATE usuarios SET activo = ? WHERE id_usuario = ?',
            [activo, id]
        );

        if (!resultado.affectedRows) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }

        res.json({ mensaje: 'Estado del usuario actualizado.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'No fue posible actualizar el usuario.'
        });
    }
});

module.exports = router;
