const express = require('express');
const router = express.Router();
const db = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const carpetaUploads = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(carpetaUploads, { recursive: true });

const almacenamiento = multer.diskStorage({
    destination: (req, file, cb) => cb(null, carpetaUploads),
    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
    }
});

const subirArchivo = multer({
    storage: almacenamiento,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!['.pdf', '.xls', '.xlsx'].includes(ext)) {
            return cb(new Error('Solo se permiten archivos PDF o Excel.'));
        }
        cb(null, true);
    }
}).single('archivo');

function errorServidor(res, error, mensaje) {
    console.error(error);
    res.status(500).json({ error: mensaje });
}

// EQUIPOS PARA FORMULARIOS
router.get('/opciones', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT id_equipo, numero_inventario, fabricante, modelo
            FROM equipos ORDER BY numero_inventario
        `);
        res.json(rows);
    } catch (error) {
        errorServidor(res, error, 'No se pudieron cargar los equipos.');
    }
});

// FALLAS
router.get('/fallas', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT f.*, e.numero_inventario, e.fabricante, e.modelo
            FROM fallas f
            JOIN equipos e ON f.id_equipo = e.id_equipo
            ORDER BY f.fecha_reporte DESC
        `);
        res.json(rows);
    } catch (error) {
        errorServidor(res, error, 'No se pudieron consultar las fallas.');
    }
});

router.post('/fallas', async (req, res) => {
    let connection;

    try {
        const { id_equipo, descripcion, nivel } = req.body;

        if (!id_equipo || !descripcion?.trim() ||
            !['Bajo', 'Medio', 'Alto'].includes(nivel)) {
            return res.status(400).json({
                error: 'Completa los datos de la falla.'
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [equipos] = await connection.query(
            'SELECT id_equipo FROM equipos WHERE id_equipo = ? AND activo = 1 FOR UPDATE',
            [id_equipo]
        );

        if (!equipos.length) {
            await connection.rollback();
            return res.status(404).json({
                error: 'El equipo no existe o está dado de baja.'
            });
        }

        const [result] = await connection.query(`
            INSERT INTO fallas
            (id_equipo, id_usuario, descripcion, nivel, estado)
            VALUES (?, ?, ?, ?, 'Reportada')
        `, [
            id_equipo,
            req.session.usuario.id_usuario,
            descripcion.trim(),
            nivel
        ]);

        if (nivel === 'Alto') {
            await connection.query(`
                UPDATE equipos
                SET estado = 'Fuera de servicio'
                WHERE id_equipo = ?
            `, [id_equipo]);
        }

        await connection.commit();

        res.status(201).json({
            mensaje: nivel === 'Alto'
                ? 'Falla registrada. El equipo quedó fuera de servicio.'
                : 'Falla registrada correctamente.',
            id: result.insertId
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        errorServidor(res, error, 'No fue posible registrar la falla.');

    } finally {
        if (connection) {
            connection.release();
        }
    }
});

router.patch('/fallas/:id/estado', async (req, res) => {
    try {
        const { estado } = req.body;
        if (!['Reportada', 'En revision', 'Resuelta'].includes(estado)) {
            return res.status(400).json({ error: 'Estado no válido.' });
        }

        const [result] = await db.query(
            'UPDATE fallas SET estado = ? WHERE id_falla = ?',
            [estado, req.params.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({ error: 'Falla no encontrada.' });
        }

        res.json({ mensaje: 'Estado actualizado.' });
    } catch (error) {
        errorServidor(res, error, 'No se pudo actualizar la falla.');
    }
});

// MANTENIMIENTOS
router.get('/mantenimientos', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT m.*, e.numero_inventario, e.fabricante, e.modelo
            FROM mantenimientos m
            JOIN equipos e ON m.id_equipo = e.id_equipo
            ORDER BY m.fecha_mantenimiento DESC
        `);
        res.json(rows);
    } catch (error) {
        errorServidor(res, error, 'No se pudieron consultar los mantenimientos.');
    }
});

router.post('/mantenimientos', async (req, res) => {
    try {
        const {
            id_equipo, tipo, fecha_mantenimiento, descripcion,
            actividades_realizadas, resultado, costo
        } = req.body;

        if (!id_equipo || !fecha_mantenimiento || !descripcion?.trim() ||
            !['Preventivo', 'Correctivo'].includes(tipo)) {
            return res.status(400).json({ error: 'Completa los datos obligatorios.' });
        }

        if (costo !== '' && costo != null &&
            (!Number.isFinite(Number(costo)) || Number(costo) < 0)) {
            return res.status(400).json({ error: 'El costo debe ser un número válido.' });
        }

        const [result] = await db.query(`
            INSERT INTO mantenimientos
            (id_equipo, tipo, fecha_mantenimiento, descripcion,
             actividades_realizadas, resultado, costo)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            id_equipo, tipo, fecha_mantenimiento, descripcion.trim(),
            actividades_realizadas || null, resultado || null,
            costo === '' || costo == null ? null : Number(costo)
        ]);

        res.status(201).json({ mensaje: 'Mantenimiento registrado.', id: result.insertId });
    } catch (error) {
        errorServidor(res, error, 'No fue posible registrar el mantenimiento.');
    }
});

// CALIBRACIONES
router.get('/calibraciones', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT c.*, e.numero_inventario, e.fabricante, e.modelo
            FROM calibraciones c
            JOIN equipos e ON c.id_equipo = e.id_equipo
            ORDER BY c.fecha_calibracion DESC
        `);
        res.json(rows);
    } catch (error) {
        errorServidor(res, error, 'No se pudieron consultar las calibraciones.');
    }
});

router.post('/calibraciones', async (req, res) => {
    try {
        const {
            id_equipo, fecha_calibracion, proxima_fecha,
            resultado, certificado, observaciones
        } = req.body;

        if (!id_equipo || !fecha_calibracion) {
            return res.status(400).json({ error: 'Selecciona equipo y fecha.' });
        }

        if (proxima_fecha && proxima_fecha < fecha_calibracion) {
            return res.status(400).json({ error: 'La próxima fecha no puede ser anterior.' });
        }

        const [result] = await db.query(`
            INSERT INTO calibraciones
            (id_equipo, fecha_calibracion, proxima_fecha, resultado, certificado, observaciones)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            id_equipo, fecha_calibracion, proxima_fecha || null,
            resultado || null, certificado || null, observaciones || null
        ]);

        res.status(201).json({ mensaje: 'Calibración registrada.', id: result.insertId });
    } catch (error) {
        errorServidor(res, error, 'No fue posible registrar la calibración.');
    }
});

// DOCUMENTOS
router.get('/documentos', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT d.*, e.numero_inventario, e.fabricante, e.modelo
            FROM documentos d
            JOIN equipos e ON d.id_equipo = e.id_equipo
            ORDER BY d.fecha_carga DESC
        `);
        res.json(rows);
    } catch (error) {
        errorServidor(res, error, 'No se pudieron consultar los documentos.');
    }
});

router.post('/documentos', (req, res) => {
    subirArchivo(req, res, async error => {
        if (error) {
            return res.status(400).json({ error: error.message });
        }

        if (!req.file) {
            return res.status(400).json({ error: 'Selecciona un archivo.' });
        }

        try {
            const { id_equipo } = req.body;

            if (!id_equipo) {
                fs.unlinkSync(req.file.path);
                return res.status(400).json({ error: 'Selecciona un equipo.' });
            }

            const ext = path.extname(req.file.originalname).toLowerCase();
            const tipo = ext === '.pdf' ? 'PDF' : 'Excel';

            const [result] = await db.query(`
                INSERT INTO documentos
                (id_equipo, nombre_archivo, tipo_archivo, ruta_archivo)
                VALUES (?, ?, ?, ?)
            `, [id_equipo, req.file.originalname, tipo, req.file.filename]);

            res.status(201).json({ mensaje: 'Documento cargado.', id: result.insertId });
        } catch (e) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            errorServidor(res, e, 'No fue posible guardar el documento.');
        }
    });
});


// REPORTES Y CONSULTAS SQL AVANZADAS
router.get('/reportes/resumen', async (req, res) => {
    try {
        const [
            [totales],
            [equiposPorEstado],
            [fallasPorNivel],
            [mantenimientosPorTipo],
            [verificacionesPorResultado]
        ] = await Promise.all([
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM equipos WHERE activo = 1) AS equipos_activos,
                    (SELECT COUNT(*) FROM fallas) AS total_fallas,
                    (SELECT COUNT(*) FROM mantenimientos) AS total_mantenimientos,
                    (SELECT COUNT(*) FROM calibraciones) AS total_calibraciones,
                    (SELECT COUNT(*) FROM verificaciones) AS total_verificaciones
            `),
            db.query(`
                SELECT estado, COUNT(*) AS total
                FROM equipos
                WHERE activo = 1
                GROUP BY estado
                ORDER BY total DESC
            `),
            db.query(`
                SELECT nivel, estado, COUNT(*) AS total
                FROM fallas
                GROUP BY nivel, estado
                ORDER BY nivel, estado
            `),
            db.query(`
                SELECT
                    tipo,
                    COUNT(*) AS cantidad,
                    COALESCE(SUM(costo), 0) AS costo_total
                FROM mantenimientos
                GROUP BY tipo
                ORDER BY tipo
            `),
            db.query(`
                SELECT resultado, COUNT(*) AS total
                FROM verificaciones
                GROUP BY resultado
                ORDER BY resultado
            `)
        ]);

        res.json({
            totales: totales[0],
            equiposPorEstado,
            fallasPorNivel,
            mantenimientosPorTipo,
            verificacionesPorResultado
        });
    } catch (error) {
        errorServidor(res, error, 'No fue posible generar el reporte.');
    }
});

module.exports = router;
