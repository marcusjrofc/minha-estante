import 'dotenv/config';
import jwt from 'jsonwebtoken';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRouter from './backend/auth.js';
import livrosRouter from './backend/livros.js';

if (!process.env.JWT_SECRET) {
    const msg = 'Erro: JWT_SECRET não está definido nas variáveis de ambiente.';
    console.error(msg);
    if (!process.env.VERCEL) {
        process.exit(1);
    }
    throw new Error(msg);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(cookieParser());

// Serve os ficheiros estáticos de public/ em ambiente local (na Vercel, a CDN serve public/)
app.use(express.static(path.join(__dirname, 'public')));

function opcoesCookie() {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
    };
}

function protegerPagina(req, res, next) {
    const token = req.cookies?.token;
    if (!token) {
        return res.redirect('/login.html');
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ['HS256'],
        });
        const usuarioId = Number(payload.usuario_id);

        if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
            res.clearCookie('token', opcoesCookie());
            return res.redirect('/login.html');
        }

        // Evita que o botão "Voltar" do navegador mostre a estante em cache após sair
        res.set('Cache-Control', 'no-store');
        next();
    } catch {
        res.clearCookie('token', opcoesCookie());
        return res.redirect('/login.html');
    }
}

app.get('/', protegerPagina, (_req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});
app.get('/index.html', protegerPagina, (_req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});
app.get('/login.html', (_req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', mensagem: 'API Node + Turso rodando!' });
});

app.use('/api/auth', authRouter);
app.use('/api/livros', livrosRouter);

if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Servidor rodando em http://127.0.0.1:${PORT}`);
    });
}

export default app;