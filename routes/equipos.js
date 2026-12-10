const express = require('express');
const router = express.Router();
const db = require('../db');
const { requiereAdmin } = require('../middleware/auth');

const estadosPermitidos = [
    'Disponible',
    'Pendiente de evaluacion',
    'Fuera de servicio',
    'En mantenimiento'
];

// Consultar equipos activos.
// El administrador puede incluir los inactivos mediante ?incluirInactivos=1.
router.get('/', async (req, res) => {
    try {
        const esAdmin = req.session.usuario.rol === 'admin';
        const incluirInactivos = esAdmin && req.query.incluirInactivos === '1';

        const [equipos] = await db.query(`
            SELECT e.*, a.nombre AS area
            FROM equipos e
            LEFT JOIN areas a ON e.id_area = a.id_area
            ${incluirInactivos ? '' : 'WHERE e.activo = 1'}
            ORDER BY e.id_equipo DESC
        `);

        res.json(equipos);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar equipos.' });
    }
});

// Registrar equipo.
router.post('/', requiereAdmin, async (req, res) => {
    try {
        const {
            numero_inventario, fabricante, modelo, numero_serie,
            fecha_adquisicion, estado, id_area, observaciones
        } = req.body;

        if (!numero_inventario?.trim() || !fabricante?.trim() ||
            !modelo?.trim() || !numero_serie?.trim()) {
            return res.status(400).json({
                error: 'Completa el número de inventario, fabricante, modelo y número de serie.'
            });
        }

        const estadoFinal = estado || 'Disponible';
        if (!estadosPermitidos.includes(estadoFinal)) {
            return res.status(400).json({ error: 'Estado no válido.' });
        }

        const [resultado] = await db.query(`
            INSERT INTO equipos
            (numero_inventario, fabricante, modelo, numero_serie,
             fecha_adquisicion, estado, id_area, observaciones)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            numero_inventario.trim(),
            fabricante.trim(),
            modelo.trim(),
            numero_serie.trim(),
            fecha_adquisicion || null,
            estadoFinal,
            id_area || null,
            observaciones || null
        ]);

        res.status(201).json({
            mensaje: 'Equipo registrado correctamente.',
            id_equipo: resultado.insertId
        });
    } catch (error) {
        console.error(error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'El número de inventario o número de serie ya existe.'
            });
        }
        res.status(500).json({ error: 'No fue posible registrar el equipo.' });
    }
});

// Editar equipo.
router.put('/:id', requiereAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const {
            numero_inventario, fabricante, modelo, numero_serie,
            fecha_adquisicion, estado, id_area, observaciones
        } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'Identificador no válido.' });
        }

        if (!numero_inventario?.trim() || !fabricante?.trim() ||
            !modelo?.trim() || !numero_serie?.trim()) {
            return res.status(400).json({
                error: 'Completa los campos obligatorios del equipo.'
            });
        }

        if (!estadosPermitidos.includes(estado)) {
            return res.status(400).json({ error: 'Estado no válido.' });
        }

        const [resultado] = await db.query(`
            UPDATE equipos
            SET numero_inventario = ?, fabricante = ?, modelo = ?,
                numero_serie = ?, fecha_adquisicion = ?, estado = ?,
                id_area = ?, observaciones = ?
            WHERE id_equipo = ? AND activo = 1
        `, [
            numero_inventario.trim(),
            fabricante.trim(),
            modelo.trim(),
            numero_serie.trim(),
            fecha_adquisicion || null,
            estado,
            id_area || null,
            observaciones || null,
            id
        ]);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'No se encontró un equipo activo con ese identificador.'
            });
        }

        res.json({ mensaje: 'Equipo actualizado correctamente.' });
    } catch (error) {
        console.error(error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'El número de inventario o número de serie ya existe.'
            });
        }
        res.status(500).json({ error: 'No fue posible actualizar el equipo.' });
    }
});

// Dar de baja o reactivar equipo sin borrar su historial.
router.patch('/:id/estado', requiereAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const activo = req.body.activo;

        if (!Number.isInteger(id) || id <= 0 || ![0, 1].includes(activo)) {
            return res.status(400).json({ error: 'Datos no válidos.' });
        }

        const [resultado] = await db.query(
            'UPDATE equipos SET activo = ? WHERE id_equipo = ?',
            [activo, id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Equipo no encontrado.' });
        }

        res.json({
            mensaje: activo === 1
                ? 'Equipo reactivado correctamente.'
                : 'Equipo dado de baja correctamente.'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'No fue posible cambiar el estado del equipo.' });
    }
});

module.exports = router;
