import { Router } from 'express';
import { createClient } from '@libsql/client';
import { error } from 'node:console';

const router = Router();

const db = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
});

const STATUS_VALIDOS = ['quero-ler', 'lendo', 'lido'];

function parseId(param) {
    const id = Number(param);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function validarDadosLivro(body) {
    const titulo = typeof body?.titulo === 'string' ? body.titulo.trim() : '';
    const autor = typeof body?.autor === 'string' ? body.autor.trim() : '';
    const status = body?.status || 'quero-ler';
    const total_paginas = Math.max(0, Number(body?.total_paginas) || 0);
    let pagina_atual = Math.max(0, Number(body?.pagina_atual) || 0);
    const capa = typeof body?.capa === 'string' ? body.capa.trim() : '';

    if (!titulo || !autor) {
        return { erro: 'Título e autor são obrigatórios.' };
    }
    if (!STATUS_VALIDOS.includes(status)) {
        return { erro: 'Status inválido. Use: quero-ler, lendo ou lido.' };
    }
    if (total_paginas > 0 && pagina_atual > total_paginas) {
        pagina_atual = total_paginas;
    }
    if (status === 'lido' && total_paginas > 0) {
        pagina_atual = total_paginas;
    }
    if (status === 'quero-ler') {
        pagina_atual = 0;
    }

    return { dados: { titulo, autor, status, pagina_atual, total_paginas, capa } };
}

// GET /api/livros - Lista todos os livros
router.get('/', async (_req, res) => {
    try {
        const result = await db.execute('SELECT * FROM livros ORDER BY id  DESC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// POST /api/livros - Cadastra um novo livro
router.post('/', async (req, res) => {
    const { erro, dados } = validarDadosLivro(req.body);
    if (erro) return res.status(400).json({ erro });

    try {
        const result = await db.execute({
            sql: `INSERT INTO livros (titulo, autor, status, pagina_atual, total_paginas, capa) VALUES (?,?,?,?,?,?)`,
            args: [
                dados.titulo,
                dados.autor,
                dados.status,
                dados.pagina_atual,
                dados.total_paginas,
                dados.capa
            ],
        });

        res.status(201).json({
            id: Number(result.lastInsertRowid),
            ...dados,
        });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// PUT /api/livros/id: - Atualiza um livro existente
router.put('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const { erro, dados } = validarDadosLivro(req.body);
    if (erro) return res.status(400).json({ erro });

    try {
        const result = await db.execute({
            sql: `UPDATE livros
            SET titulo = ?, autor = ?, status = ?, pagina_atual = ?, total_paginas = ?, capa = ?
            WHERE id = ?`,
            args: [
                dados.titulo,
                dados.autor,
                dados.status,
                dados.pagina_atual,
                dados.total_paginas,
                dados.capa,
                id,
            ],
        });

        if (result.rowsAffected === 0) {
            return res.status(404).json({ erro: 'Livro não encontrado.' });
        }

        res.json({ id, ...dados });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// DELETE /api/livros:id - Remove um livro
router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    try {
        const result = await db.execute({
            sql: 'DELETE FROM livros WHERE id = ?',
            args: [id],
        });

        if(result.rowsAffected === 0){
            return res.status(404).json({erro: 'Livro não encontrado.'});
        }

        res.json({ok: true, id});
    } catch (err) {
        res.status(500).json({erro: err.message});
    }
});

export default router;