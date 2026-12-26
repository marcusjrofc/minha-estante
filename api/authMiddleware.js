import jwt from 'jsonwebtoken';

export function autenticar(req, res, next) {
    const token = req.cookies?.token;

    if (!token) {
        return res.status(401).json({ erro: 'Não autenticado. Faça login para continuar.' });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ['HS256'],
        });
        const usuarioId = Number(payload.usuario_id);

        if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
            return res.status(401).json({ erro: 'Token inválido.' });
        }

        req.usuarioId = usuarioId;
        next();
    } catch {
        return res.status(401).json({erro: 'Sessão inválida ou expirada. Faça login novamente.'});
    }
}