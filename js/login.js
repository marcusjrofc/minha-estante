const subtitulo = document.getElementById('subtituloAuth');
const authTabs = document.getElementById('authTabs');
const mensagemBox = document.getElementById('mensagemAuth');
const botoesTab = document.querySelectorAll('.tab-btn');
const formularios = document.querySelectorAll('.auth-form');

const formLogin = document.getElementById('formLogin');
const formCadastro = document.getElementById('formCadastro');
const formEsqueci = document.getElementById('formEsqueci');
const formRedefinir = document.getElementById('formRedefinir');

const SUBTITULOS = {
    login: 'Entre para acessar os seus livros.',
    cadastro: 'Crie sua conta para organizar sua estante.',
    esqueci: 'Informe seu e-mail para receber o código de 6 dígitos.',
    redefinir: 'Digite o código enviado e escolha uma nova senha.'
};

const ICONE_OLHO = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
        <circle cx="12" cy="12" r="3"/>
    </svg>
`;

const ICONE_OLHO_FECHADO = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
        <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
`;

function atualizarBotaoSenha(botao, visivel) {
    botao.innerHTML = visivel ? ICONE_OLHO_FECHADO : ICONE_OLHO;
    botao.setAttribute('aria-label', visivel ? 'Ocultar senha' : 'Mostrar senha');
    botao.setAttribute('aria-pressed', String(visivel));
}

function ocultarTodasSenhas() {
    document.querySelectorAll('.campo-senha').forEach((grupo) => {
        const input = grupo.querySelector('input');
        const botao = grupo.querySelector('.btn-toggle-senha');
        if (input && botao) {
            input.type = 'password';
            atualizarBotaoSenha(botao, false);
        }
    });
}

document.querySelectorAll('.campo-senha').forEach((grupo) => {
    const input = grupo.querySelector('input');
    const botao = grupo.querySelector('.btn-toggle-senha');
    if (!input || !botao) return;

    atualizarBotaoSenha(botao, false);

    botao.addEventListener('click', () => {
        const mostrar = input.type === 'password';
        input.type = mostrar ? 'text' : 'password';
        atualizarBotaoSenha(botao, mostrar);
        input.focus();
    });
});

function mostrarMensagem(texto, tipo = 'erro') {
    mensagemBox.textContent = texto;
    mensagemBox.className = `mensagem-auth ${tipo}`;
    mensagemBox.hidden = false;
}

function limparMensagem() {
    mensagemBox.hidden = true;
    mensagemBox.textContent = '';
}

function mostrarTela(tela, preservarMensagem = false) {
    ocultarTodasSenhas();
    if (!preservarMensagem) limparMensagem();

    formularios.forEach((form) => {
        form.hidden = form.dataset.view !== tela;
    });

    const mostraAbas = tela === 'login' || tela === 'cadastro';
    authTabs.hidden = !mostraAbas;

    botoesTab.forEach((btn) => {
        const ativo = btn.dataset.tela === tela;
        btn.classList.toggle('ativo', ativo);
        btn.setAttribute('aria-selected', String(ativo));
    });

    subtitulo.textContent = SUBTITULOS[tela] || SUBTITULOS.login;
}

async function enviarJson(url, dados) {
    const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
    });

    const json = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
        throw new Error(json.erro || 'Erro ao comunicar com o servidor.');
    }

    return json;
}

// Se já estiver logado, vai direto para a estante
async function verificarSessaoAtiva() {
    try {
        const resposta = await fetch('/api/auth/me');
        if (resposta.ok) {
            window.location.replace('/');
        }
    } catch {
        // Sem conexão momentânea, mantém na tela de login
    }
}

// Troca de abas e links internos
botoesTab.forEach((btn) => {
    btn.addEventListener('click', () => mostrarTela(btn.dataset.tela));
});

document.querySelectorAll('[data-ir]').forEach((btn) => {
    btn.addEventListener('click', () => mostrarTela(btn.dataset.ir));
});

// Mantém apenas números no campo de código
const inputCodigo = document.getElementById('redefCodigo');
inputCodigo.addEventListener('input', () => {
    inputCodigo.value = inputCodigo.value.replace(/\D/g, '').slice(0, 6);
});

// 1. Login
formLogin.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparMensagem();

    const btn = formLogin.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
        await enviarJson('/api/auth/login', {
            email: document.getElementById('loginEmail').value.trim(),
            senha: document.getElementById('loginSenha').value
        });
        window.location.replace('/');
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    } finally {
        btn.disabled = false;
    }
});

// 2. Cadastro
formCadastro.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparMensagem();

    const btn = formCadastro.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
        await enviarJson('/api/auth/cadastro', {
            nome: document.getElementById('cadastroNome').value.trim(),
            email: document.getElementById('cadastroEmail').value.trim(),
            senha: document.getElementById('cadastroSenha').value
        });
        window.location.replace('/');
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    } finally {
        btn.disabled = false;
    }
});

// 3. Solicitar código de recuperação
formEsqueci.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparMensagem();

    const email = document.getElementById('esqueciEmail').value.trim();
    const btn = formEsqueci.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
        const dados = await enviarJson('/api/auth/esqueci-senha', { email });
        document.getElementById('redefEmail').value = email;
        mostrarMensagem(
            dados.mensagem || 'Se esse e-mail estiver cadastrado, enviaremos um código de 6 dígitos.',
            'sucesso'
        );
        mostrarTela('redefinir', true);
        inputCodigo.focus();
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    } finally {
        btn.disabled = false;
    }
});

// 4. Redefinir senha com código
formRedefinir.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparMensagem();

    const email = document.getElementById('redefEmail').value.trim();
    const codigo = inputCodigo.value.trim();
    const novaSenha = document.getElementById('redefSenha').value;
    const confirmar = document.getElementById('redefConfirmar').value;

    if (codigo.length !== 6) {
        mostrarMensagem('Digite o código completo de 6 dígitos.', 'erro');
        return;
    }
    if (novaSenha !== confirmar) {
        mostrarMensagem('As senhas não conferem.', 'erro');
        return;
    }

    const btn = formRedefinir.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
        const dados = await enviarJson('/api/auth/redefinir-senha', {
            email,
            codigo,
            nova_senha: novaSenha
        });
        formRedefinir.reset();
        document.getElementById('loginEmail').value = email;
        mostrarMensagem(dados.mensagem || 'Senha redefinida com sucesso! Faça login.', 'sucesso');
        mostrarTela('login', true);
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    } finally {
        btn.disabled = false;
    }
});

verificarSessaoAtiva();