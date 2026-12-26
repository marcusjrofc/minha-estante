import { Router } from 'express';
import db from './db.js';
import { autenticar } from './authMiddleware.js';

const router = Router();
router.use(autenticar);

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

// GET /api/livros - Lista apenas os livros do usuário autenticado
router.get('/', async (req, res) => {
    try {
        const result = await db.execute({
            sql: `SELECT id, titulo, autor, status, pagina_atual, total_paginas, capa
                  FROM livros
                  WHERE usuario_id = ?
                  ORDER BY id DESC`,
            args: [req.usuarioId],
        });
        res.json(result.rows);
    } catch (err) {
        console.error('Erro ao listar livros:', err);
        res.status(500).json({ erro: 'Erro interno ao listar livros.' });
    }
});

// POST /api/livros - Cadastra um novo livro vinculado ao usuário autenticado
router.post('/', async (req, res) => {
    const { erro, dados } = validarDadosLivro(req.body);
    if (erro) return res.status(400).json({ erro });

    try {
        const result = await db.execute({
            sql: `INSERT INTO livros (titulo, autor, status, pagina_atual, total_paginas, capa, usuario_id)
                  VALUES (?, ?, ?, ?, ?, ?, ?)`,
            args: [
                dados.titulo,
                dados.autor,
                dados.status,
                dados.pagina_atual,
                dados.total_paginas,
                dados.capa,
                req.usuarioId,
            ],
        });

        res.status(201).json({
            id: Number(result.lastInsertRowid),
            ...dados,
        });
    } catch (err) {
        console.error('Erro ao criar livro:', err);
        res.status(500).json({ erro: 'Erro interno ao cadastrar livro.' });
    }
});

// PUT /api/livros/:id - Atualiza um livro do usuário autenticado
router.put('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const { erro, dados } = validarDadosLivro(req.body);
    if (erro) return res.status(400).json({ erro });

    try {
        const result = await db.execute({
            sql: `UPDATE livros
                  SET titulo = ?, autor = ?, status = ?, pagina_atual = ?, total_paginas = ?, capa = ?
                  WHERE id = ? AND usuario_id = ?`,
            args: [
                dados.titulo,
                dados.autor,
                dados.status,
                dados.pagina_atual,
                dados.total_paginas,
                dados.capa,
                id,
                req.usuarioId,
            ],
        });

        if (result.rowsAffected === 0) {
            return res.status(404).json({ erro: 'Livro não encontrado.' });
        }

        res.json({ id, ...dados });
    } catch (err) {
        console.error('Erro ao atualizar livro:', err);
        res.status(500).json({ erro: 'Erro interno ao atualizar livro.' });
    }
});

// DELETE /api/livros/:id - Remove um livro do usuário autenticado
router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    try {
        const result = await db.execute({
            sql: 'DELETE FROM livros WHERE id = ? AND usuario_id = ?',
            args: [id, req.usuarioId],
        });

        if (result.rowsAffected === 0) {
            return res.status(404).json({ erro: 'Livro não encontrado.' });
        }

        res.json({ ok: true, id });
    } catch (err) {
        console.error('Erro ao remover livro:', err);
        res.status(500).json({ erro: 'Erro interno ao remover livro.' });
    }
});

export default router;