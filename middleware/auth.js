function requiereSesion(req, res, next) {
    if (!req.session || !req.session.usuario) {
        return res.status(401).json({
            error: 'Debes iniciar sesión para continuar.'
        });
    }

    next();
}

function requiereAdmin(req, res, next) {
    if (!req.session || !req.session.usuario) {
        return res.status(401).json({
            error: 'Debes iniciar sesión.'
        });
    }

    if (req.session.usuario.rol !== 'admin') {
        return res.status(403).json({
            error: 'No tienes permisos para realizar esta operación.'
        });
    }

    next();
}

module.exports = {
    requiereSesion,
    requiereAdmin
};
