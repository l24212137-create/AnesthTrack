const express = require('express');
const path = require('path');
const session = require('express-session');
require('dotenv').config();

const db = require('./db');
const authRoutes = require('./routes/auth');
const equiposRoutes = require('./routes/equipos');
const verificacionesRoutes = require('./routes/verificaciones');
const operacionesRoutes = require('./routes/operaciones');
const usuariosRoutes = require('./routes/usuarios');

const { requiereSesion } = require('./middleware/auth');

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 1000 * 60 * 60 * 8
    }
}));

// Proteger el acceso directo al panel
app.get('/index.html', (req, res) => {
    if (!req.session.usuario) {
        return res.redirect('/login');
    }
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Archivos públicos y pantallas de acceso
app.use(express.static(path.join(__dirname, 'public'), {
    index: false
}));

app.get('/login', (req, res) => {
    if (req.session.usuario) {
        return res.redirect('/');
    }
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/registro', (req, res) => {
    if (req.session.usuario) {
        return res.redirect('/');
    }
    res.sendFile(path.join(__dirname, 'public', 'registro.html'));
});

app.get('/', (req, res) => {
    if (!req.session.usuario) {
        return res.redirect('/login');
    }

    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Rutas de autenticación
app.use('/api/auth', authRoutes);

// Todo lo demás requiere sesión
app.use('/uploads', requiereSesion,
    express.static(path.join(__dirname, 'uploads'))
);

app.use('/api', requiereSesion);
app.use('/api/usuarios', usuariosRoutes);

app.use('/api/equipos', equiposRoutes);
app.use('/api/verificaciones', verificacionesRoutes);
app.use('/api', operacionesRoutes);

app.get('/api/estado', async (req, res) => {
    try {
        const [equipos] = await db.query(
            'SELECT COUNT(*) AS total FROM equipos'
        );

        res.json({
            sistema: 'AnesthTrack',
            estado: 'Funcionando',
            equipos_registrados: equipos[0].total
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Error al consultar la base de datos.'
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log('================================');
    console.log('ANESTHTRACK INICIADO');
    console.log(`Servidor: http://localhost:${PORT}`);
    console.log('================================');
});
