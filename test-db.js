require('dotenv').config();
const db = require('./db');

async function probarConexion() {
    try {
        const [resultados] = await db.query('SELECT DATABASE() AS base_datos');
        console.log('CONEXIÓN EXITOSA');
        console.log('Base de datos:', resultados[0].base_datos);
    } catch (error) {
        console.error('ERROR DE CONEXIÓN:', error.message);
    } finally {
        await db.end();
    }
}

probarConexion();
