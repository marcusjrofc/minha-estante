import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from './db.js';
import { autenticar } from './authMiddleware.js';
import { enviarCodigoRecuperacao } from './email.js';

const router = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODIGO_REGEX = /^\d{6}$/;
const MAX_TENTATIVAS_CODIGO = 5;
const MENSAGEM_RECUPERACAO_GENERICA =
    'Se esse e-mail estiver cadastrado, enviaremos um código de 6 dígitos.';

const tentativasRecuperacao = new Map();

function normalizarEmail(valor) {
    return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

function opcoesCookie() {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
    };
}

function definirCookieSessao(res, usuarioId) {
    const token = jwt.sign(
        { usuario_id: usuarioId },
        process.env.JWT_SECRET,
        { expiresIn: '7d', algorithm: 'HS256' }
    );

    res.cookie('token', token, {
        ...opcoesCookie(),
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}

// POST /api/auth/cadastro
router.post('/cadastro', async (req, res) => {
    const nome = typeof req.body?.nome === 'string' ? req.body.nome.trim() : '';
    const email = normalizarEmail(req.body?.email);
    const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';

    if (nome.length < 2) {
        return res.status(400).json({ erro: 'Informe um nome com pelo menos 2 caracteres.' });
    }
    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (senha.length < 6 || senha.length > 72) {
        return res.status(400).json({ erro: 'A senha deve ter entre 6 e 72 caracteres.' });
    }

    try {
        const senhaHash = await bcrypt.hash(senha, 10);
        const result = await db.execute({
            sql: 'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
            args: [nome, email, senhaHash],
        });

        const usuarioId = Number(result.lastInsertRowid);
        definirCookieSessao(res, usuarioId);

        res.status(201).json({
            usuario: { id: usuarioId, nome, email },
        });
    } catch (err) {
        const msg = String(err?.message || '');
        if (msg.includes('UNIQUE') || msg.includes('SQLITE_CONSTRAINT')) {
            return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
        }

        console.error('Erro ao cadastrar usuário:', err);
        res.status(500).json({ erro: 'Erro interno ao criar a conta.' });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    const email = normalizarEmail(req.body?.email);
    const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';

    if (!EMAIL_REGEX.test(email) || !senha) {
        return res.status(400).json({ erro: 'Informe e-mail e senha.' });
    }

    try {
        const result = await db.execute({
            sql: 'SELECT id, nome, email, senha_hash FROM usuarios WHERE email = ? LIMIT 1',
            args: [email],
        });

        const usuario = result.rows[0];
        if (!usuario) {
            return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
        }

        const senhaCorreta = await bcrypt.compare(senha, String(usuario.senha_hash));
        if (!senhaCorreta) {
            return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
        }

        const usuarioId = Number(usuario.id);
        definirCookieSessao(res, usuarioId);

        res.json({
            usuario: {
                id: usuarioId,
                nome: String(usuario.nome),
                email: String(usuario.email),
            },
        });
    } catch (err) {
        console.error('Erro ao fazer login:', err);
        res.status(500).json({ erro: 'Erro interno ao autenticar.' });
    }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
    res.clearCookie('token', opcoesCookie());
    res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', autenticar, async (req, res) => {
    try {
        const result = await db.execute({
            sql: 'SELECT id, nome, email FROM usuarios WHERE id = ? LIMIT 1',
            args: [req.usuarioId],
        });

        const usuario = result.rows[0];
        if (!usuario) {
            res.clearCookie('token', opcoesCookie());
            return res.status(401).json({ erro: 'Sessão inválida.' });
        }

        res.json({
            usuario: {
                id: Number(usuario.id),
                nome: String(usuario.nome),
                email: String(usuario.email),
            },
        });
    } catch (err) {
        console.error('Erro ao buscar usuário autenticado:', err);
        res.status(500).json({ erro: 'Erro interno ao verificar a sessão.' });
    }
});

// POST /api/auth/esqueci-senha
router.post('/esqueci-senha', async (req, res) => {
    const email = normalizarEmail(req.body?.email);

    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }

    try {
        const result = await db.execute({
            sql: 'SELECT id, nome, email FROM usuarios WHERE email = ? LIMIT 1',
            args: [email],
        });

        const usuario = result.rows[0];
        if (!usuario) {
            return res.json({ ok: true, mensagem: MENSAGEM_RECUPERACAO_GENERICA });
        }

        const usuarioId = Number(usuario.id);

        // Cooldown de 60 segundos para evitar spam de e-mails
        const recente = await db.execute({
            sql: `SELECT id FROM codigos_recuperacao
                  WHERE usuario_id = ? AND criado_em > datetime('now', '-60 seconds')
                  LIMIT 1`,
            args: [usuarioId],
        });
        if (recente.rows.length > 0) {
            return res.json({ ok: true, mensagem: MENSAGEM_RECUPERACAO_GENERICA });
        }

        const codigo = crypto.randomInt(100000, 1000000).toString();
        const codigoHash = await bcrypt.hash(codigo, 10);

        await db.execute({
            sql: 'UPDATE codigos_recuperacao SET usado = 1 WHERE usuario_id = ? AND usado = 0',
            args: [usuarioId],
        });

        const insertResult = await db.execute({
            sql: `INSERT INTO codigos_recuperacao (usuario_id, codigo_hash, expira_em)
                  VALUES (?, ?, datetime('now', '+15 minutes'))`,
            args: [usuarioId, codigoHash],
        });

        try {
            await enviarCodigoRecuperacao({
                email: String(usuario.email),
                nome: String(usuario.nome),
                codigo,
            });
        } catch (erroEmail) {
            console.error('Falha ao enviar e-mail de recuperação:', erroEmail);
            await db.execute({
                sql: 'UPDATE codigos_recuperacao SET usado = 1 WHERE id = ?',
                args: [Number(insertResult.lastInsertRowid)],
            });
        }

        res.json({ ok: true, mensagem: MENSAGEM_RECUPERACAO_GENERICA });
    } catch (err) {
        console.error('Erro em esqueci-senha:', err);
        res.status(500).json({ erro: 'Erro interno ao solicitar recuperação.' });
    }
});

// POST /api/auth/redefinir-senha
router.post('/redefinir-senha', async (req, res) => {
    const email = normalizarEmail(req.body?.email);
    const codigo = typeof req.body?.codigo === 'string' ? req.body.codigo.trim() : '';
    const novaSenha = typeof req.body?.nova_senha === 'string' ? req.body.nova_senha : '';

    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (!CODIGO_REGEX.test(codigo)) {
        return res.status(400).json({ erro: 'O código deve conter 6 dígitos numéricos.' });
    }
    if (novaSenha.length < 6 || novaSenha.length > 72) {
        return res.status(400).json({ erro: 'A nova senha deve ter entre 6 e 72 caracteres.' });
    }

    try {
        const userResult = await db.execute({
            sql: 'SELECT id FROM usuarios WHERE email = ? LIMIT 1',
            args: [email],
        });

        const usuario = userResult.rows[0];
        if (!usuario) {
            return res.status(400).json({ erro: 'Código inválido ou expirado.' });
        }

        const usuarioId = Number(usuario.id);

        const codigoResult = await db.execute({
            sql: `SELECT id, codigo_hash
                  FROM codigos_recuperacao
                  WHERE usuario_id = ? AND usado = 0 AND expira_em > datetime('now')
                  ORDER BY id DESC
                  LIMIT 1`,
            args: [usuarioId],
        });

        const registro = codigoResult.rows[0];
        if (!registro) {
            return res.status(400).json({ erro: 'Código inválido ou expirado.' });
        }

        const registroId = Number(registro.id);
        const codigoValido = await bcrypt.compare(codigo, String(registro.codigo_hash));

        if (!codigoValido) {
            const tentativas = (tentativasRecuperacao.get(registroId) || 0) + 1;

            if (tentativas >= MAX_TENTATIVAS_CODIGO) {
                tentativasRecuperacao.delete(registroId);
                await db.execute({
                    sql: 'UPDATE codigos_recuperacao SET usado = 1 WHERE id = ?',
                    args: [registroId],
                });
                return res.status(400).json({ erro: 'Muitas tentativas inválidas. Solicite um novo código.' });
            }

            tentativasRecuperacao.set(registroId, tentativas);
            return res.status(400).json({ erro: 'Código inválido ou expirado.' });
        }

        tentativasRecuperacao.delete(registroId);
        const novaSenhaHash = await bcrypt.hash(novaSenha, 10);

        await db.batch(
            [
                {
                    sql: 'UPDATE usuarios SET senha_hash = ? WHERE id = ?',
                    args: [novaSenhaHash, usuarioId],
                },
                {
                    sql: 'UPDATE codigos_recuperacao SET usado = 1 WHERE usuario_id = ? AND usado = 0',
                    args: [usuarioId],
                },
            ],
            'write'
        );

        res.clearCookie('token', opcoesCookie());
        res.json({ ok: true, mensagem: 'Senha redefinida com sucesso!' });
    } catch (err) {
        console.error('Erro ao redefinir senha:', err);
        res.status(500).json({ erro: 'Erro interno ao redefinir a senha.' });
    }
});

export default router;