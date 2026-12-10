const express = require('express');
const router = express.Router();
const db = require('../db');

// Consultar equipos y protocolos disponibles
router.get('/opciones', async (req, res) => {
    try {
        const [equipos] = await db.query(`
            SELECT id_equipo, numero_inventario, fabricante, modelo, estado
            FROM equipos
            ORDER BY fabricante, modelo
        `);

        const [protocolos] = await db.query(`
            SELECT id_protocolo, fabricante, modelo, nombre, tipo
            FROM protocolos
            WHERE activo = TRUE
            ORDER BY fabricante, modelo, tipo
        `);

        res.json({ equipos, protocolos });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar las opciones.' });
    }
});

// Consultar historial
router.get('/', async (req, res) => {
    try {
        const [verificaciones] = await db.query(`
            SELECT
                v.id_verificacion,
                v.fecha_hora,
                v.resultado,
                v.observaciones,
                e.numero_inventario,
                e.fabricante,
                e.modelo,
                p.nombre AS protocolo,
                p.tipo
            FROM verificaciones v
            INNER JOIN equipos e ON v.id_equipo = e.id_equipo
            INNER JOIN protocolos p ON v.id_protocolo = p.id_protocolo
            ORDER BY v.fecha_hora DESC
        `);

        res.json(verificaciones);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar verificaciones.' });
    }
});

// Registrar una verificación
router.post('/', async (req, res) => {
    try {
        const {
            id_equipo,
            id_protocolo,
            resultado,
            observaciones
        } = req.body;

        const resultadosPermitidos = [
            'Aprobada',
            'No aprobada',
            'Pendiente'
        ];

        if (!id_equipo || !id_protocolo ||
            !resultadosPermitidos.includes(resultado)) {
            return res.status(400).json({
                error: 'Selecciona un equipo, un protocolo y un resultado válido.'
            });
        }

        const [equipo] = await db.query(
            'SELECT id_equipo FROM equipos WHERE id_equipo = ?',
            [id_equipo]
        );

        const [protocolo] = await db.query(
            'SELECT id_protocolo FROM protocolos WHERE id_protocolo = ? AND activo = TRUE',
            [id_protocolo]
        );

        if (!equipo.length || !protocolo.length) {
            return res.status(400).json({
                error: 'El equipo o protocolo seleccionado no existe.'
            });
        }

        const [registro] = await db.query(`
            INSERT INTO verificaciones
            (id_equipo, id_protocolo, resultado, observaciones)
            VALUES (?, ?, ?, ?)
        `, [
            id_equipo,
            id_protocolo,
            resultado,
            observaciones || null
        ]);

        res.status(201).json({
            mensaje: 'Verificación registrada correctamente.',
            id_verificacion: registro.insertId
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'No fue posible registrar la verificación.'
        });
    }
});

module.exports = router;
