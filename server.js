import 'dotenv/config';
import express from 'express';
import livrosRouter from './api/livros.js';

const app = express();
app.use(express.json());
app.use(express.static('.'));

app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', mensagem: 'API Node + Turso rodando!'});
});

app.use('/api/livros', livrosRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando em http://127.0.0.1:${PORT}`);
});