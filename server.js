import 'dotenv/config';
import jwt from 'jsonwebtoken';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRouter from './api/auth.js';
import livrosRouter from './api/livros.js';

if(!process.env.JWT_SECRET){
    console.error('Erro: JWT_SECRET não está definifo no ficheiro .env.');
    process.exit(1);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(cookieParser());

// Serve apenas as pastas e páginas públicas do front-end (protege o .env e a pasta api/)
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));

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
    res.sendFile(path.join(__dirname, 'index.html'));
});
app.get('/index.html', protegerPagina, (_req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});
app.get('/login.html', (_req, res) => {
    res.sendFile(path.join(__dirname, 'login.html'));
});

app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', mensagem: 'API Node + Turso rodando!'});
});

app.use('/api/auth',authRouter);
app.use('/api/livros', livrosRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando em http://127.0.0.1:${PORT}`);
});