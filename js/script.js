// =========================================================
// PASSO 1: MODAL
// =========================================================
const modal = document.getElementById('modalLivro');
const btnAbrir = document.getElementById('btnAbrirModal');
const btnFechar = document.getElementById('btnFecharModal');
const btnCancelar = document.getElementById('btnCancelarModal');

btnAbrir.addEventListener('click', abrirModalNovo);

btnFechar.addEventListener('click', () => {
    modal.close();
});

btnCancelar.addEventListener('click', () => {
    modal.close();
});

modal.addEventListener('click', (evento) => {
    if (evento.target === modal) {
        modal.close();
    }
});

// =========================================================
// UTILITÁRIOS
// =========================================================
function normalizarTexto(texto) {
    return (texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

function escaparHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto || '';
    return div.innerHTML;
}

// =========================================================
// PASSO 2: BUSCA DE LIVROS (GOOGLE BOOKS + OPEN LIBRARY)
// =========================================================
const buscaApiInput = document.getElementById('buscaApiInput');
const btnBuscarApi = document.getElementById('btnBuscarApi');
const resultadosApi = document.getElementById('resultadosApi');

const campoTitulo = document.getElementById('titulo');
const campoAutor = document.getElementById('autor');
const campoTotalPaginas = document.getElementById('totalPaginas');
const campoCapa = document.getElementById('capa');

function renderizarResultadosApi(livros) {
    resultadosApi.innerHTML = '';

    livros.forEach((livro) => {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'resultado-item';
        botao.innerHTML = `
            ${livro.capa ? `<img src="${escaparHtml(livro.capa)}" alt="">` : '<div class="resultado-sem-capa"></div>'}
            <div class="resultado-texto">
                <strong>${escaparHtml(livro.titulo)}</strong>
                <span>${escaparHtml(livro.autor)}${livro.paginas ? ` • ${livro.paginas} págs.` : ''}</span>
            </div>
        `;

        botao.addEventListener('click', () => {
            campoTitulo.value = livro.titulo;
            campoAutor.value = livro.autor;
            campoTotalPaginas.value = livro.paginas;
            campoCapa.value = livro.capa;
            resultadosApi.innerHTML = '';
            buscaApiInput.value = '';
        });

        resultadosApi.appendChild(botao);
    });
}

async function pesquisarLivrosNaApi() {
    const termo = buscaApiInput.value.trim();
    if (!termo) return;

    resultadosApi.innerHTML = '<p class="api-aviso">Buscando livros...</p>';

    // 1ª tentativa: Google Books
    try {
        const urlGoogle = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(termo)}&maxResults=5`;
        const resposta = await fetch(urlGoogle);

        if (resposta.ok) {
            const dados = await resposta.json();
            if (dados.items && dados.items.length > 0) {
                const livros = dados.items.map((item) => {
                    const info = item.volumeInfo;
                    return {
                        titulo: info.title || 'Sem título',
                        autor: info.authors ? info.authors.join(', ') : 'Autor desconhecido',
                        paginas: info.pageCount || 0,
                        capa: info.imageLinks?.thumbnail?.replace('http://', 'https://') || ''
                    };
                });
                renderizarResultadosApi(livros);
                return;
            }
        } else {
            console.warn('Google Books retornou status:', resposta.status);
        }
    } catch (erro) {
        console.warn('Falha no Google Books, tentando Open Library...', erro);
    }

    // 2ª tentativa (plano B): Open Library
    try {
        const urlOpen = `https://openlibrary.org/search.json?q=${encodeURIComponent(termo)}&limit=5`;
        const resposta = await fetch(urlOpen);
        const dados = await resposta.json();

        if (!dados.docs || dados.docs.length === 0) {
            resultadosApi.innerHTML = '<p class="api-aviso">Nenhum livro encontrado. Preencha manualmente abaixo.</p>';
            return;
        }

        const livros = dados.docs.map((doc) => ({
            titulo: doc.title || 'Sem título',
            autor: doc.author_name ? doc.author_name.join(', ') : 'Autor desconhecido',
            paginas: doc.number_of_pages_median || 0,
            capa: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : ''
        }));

        renderizarResultadosApi(livros);
    } catch (erro) {
        resultadosApi.innerHTML = '<p class="api-aviso">Erro ao buscar nas APIs. Tente novamente.</p>';
    }
}

btnBuscarApi.addEventListener('click', pesquisarLivrosNaApi);

buscaApiInput.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') {
        evento.preventDefault();
        pesquisarLivrosNaApi();
    }
});

// =========================================================
// PASSO 3: CAMADA DE DADOS (localStorage hoje -> Turso depois)
// =========================================================
const STORAGE_KEY = 'minha_estante_livros';

const apiLivros = {
    async listar() {
        const salvo = localStorage.getItem(STORAGE_KEY);
        return salvo ? JSON.parse(salvo) : [];
    },

    async criar(dados) {
        const livros = await this.listar();
        const novoLivro = { id: String(Date.now()), ...dados };
        livros.unshift(novoLivro);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(livros));
        return novoLivro;
    },

    async atualizar(id, dados) {
        const livros = await this.listar();
        const atualizados = livros.map((l) => (l.id === id ? { ...l, ...dados } : l));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(atualizados));
    },

    async remover(id) {
        const livros = await this.listar();
        const filtrados = livros.filter((l) => l.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(filtrados));
    }
};

// =========================================================
// ELEMENTOS E ESTADO DA ESTANTE
// =========================================================
let listaLivros = [];

const gradeLivros = document.getElementById('gradeLivros');
const modalTitulo = document.getElementById('modalTitulo');
const buscaApiBox = document.getElementById('buscaApiBox');

const formLivro = document.getElementById('formLivro');
const campoId = document.getElementById('livroId');
const campoStatus = document.getElementById('status');
const campoPaginaAtual = document.getElementById('paginaAtual');

const ROTULOS_STATUS = {
    'lendo': 'Lendo',
    'lido': 'Lido',
    'quero-ler': 'Quero ler'
};

function calcularPorcentagem(atual, total) {
    if (!total || total <= 0) return 0;
    return Math.min(100, Math.round((atual / total) * 100));
}

// =========================================================
// RENDERIZAÇÃO DOS CARDS
// =========================================================
function renderizarEstante(livrosParaExibir = listaLivros) {
    if (livrosParaExibir.length === 0) {
        gradeLivros.innerHTML = `
            <div class="estado-vazio">
                <p>Sua estante ainda está vazia. Clique em "+ Adicionar livro" para começar.</p>
            </div>
        `;
        return;
    }

    gradeLivros.innerHTML = livrosParaExibir
        .map((livro) => {
            const pct = calcularPorcentagem(livro.paginaAtual, livro.totalPaginas);
            const capaHtml = livro.capa
                ? `<img class="capa-img" src="${escaparHtml(livro.capa)}" alt="Capa de ${escaparHtml(livro.titulo)}">`
                : `<div class="capa-placeholder">Sem capa</div>`;

            const progressoHtml =
                livro.status === 'lendo' && livro.totalPaginas > 0
                    ? `
                        <div class="progresso-box">
                            <div class="barra-fundo">
                                <div class="barra-preenchida" style="width: ${pct}%;"></div>
                            </div>
                            <small>${pct}% (${livro.paginaAtual}/${livro.totalPaginas} págs.)</small>
                        </div>
                    `
                    : '';

            return `
                <article class="card-livro">
                    ${capaHtml}
                    <div class="card-info">
                        <span class="badge badge-${livro.status}">${ROTULOS_STATUS[livro.status]}</span>
                        <h2 class="livro-titulo">${escaparHtml(livro.titulo)}</h2>
                        <p class="livro-autor">${escaparHtml(livro.autor)}</p>
                        ${progressoHtml}
                        <div class="card-acoes">
                            <button type="button" class="btn-card" data-acao="editar" data-id="${livro.id}">Editar</button>
                            <button type="button" class="btn-card btn-excluir" data-acao="excluir" data-id="${livro.id}">Remover</button>
                        </div>
                    </div>
                </article>
            `;
        })
        .join('');
}

async function carregarEstante() {
    listaLivros = await apiLivros.listar();
    renderizarEstante();
}

// =========================================================
// SALVAR, EDITAR E REMOVER LIVROS
// =========================================================
function abrirModalNovo() {
    formLivro.reset();
    campoId.value = '';
    modalTitulo.textContent = 'Adicionar novo livro';
    buscaApiBox.style.display = 'block';
    resultadosApi.innerHTML = '';
    buscaApiInput.value = '';
    modal.showModal();
}

function abrirModalEdicao(livro) {
    campoId.value = livro.id;
    campoTitulo.value = livro.titulo;
    campoAutor.value = livro.autor;
    campoStatus.value = livro.status;
    campoPaginaAtual.value = livro.paginaAtual;
    campoTotalPaginas.value = livro.totalPaginas;
    campoCapa.value = livro.capa || '';

    modalTitulo.textContent = 'Editar livro';
    buscaApiBox.style.display = 'none';
    modal.showModal();
}

campoStatus.addEventListener('change', () => {
    const total = Number(campoTotalPaginas.value);
    if (campoStatus.value === 'lido' && total > 0) {
        campoPaginaAtual.value = total;
    } else if (campoStatus.value === 'quero-ler') {
        campoPaginaAtual.value = 0;
    }
});

formLivro.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const totalPaginas = Math.max(0, Number(campoTotalPaginas.value) || 0);
    let paginaAtual = Math.max(0, Number(campoPaginaAtual.value) || 0);
    const status = campoStatus.value;

    if (totalPaginas > 0 && paginaAtual > totalPaginas) {
        paginaAtual = totalPaginas;
    }
    if (status === 'lido' && totalPaginas > 0) {
        paginaAtual = totalPaginas;
    }

    const dados = {
        titulo: campoTitulo.value.trim(),
        autor: campoAutor.value.trim(),
        status,
        paginaAtual,
        totalPaginas,
        capa: campoCapa.value.trim()
    };

    if (campoId.value) {
        await apiLivros.atualizar(campoId.value, dados);
    } else {
        await apiLivros.criar(dados);
    }

    modal.close();
    await carregarEstante();
});

gradeLivros.addEventListener('click', async (evento) => {
    const btn = evento.target.closest('button[data-acao]');
    if (!btn) return;

    const { acao, id } = btn.dataset;

    if (acao === 'editar') {
        const livro = listaLivros.find((l) => l.id === id);
        if (livro) abrirModalEdicao(livro);
    }

    if (acao === 'excluir') {
        await apiLivros.remover(id);
        await carregarEstante();
    }
});

// Carrega os livros assim que a página abre
carregarEstante();