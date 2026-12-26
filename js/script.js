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

async function buscarTotalPaginas(livro) {
    const autorPrincipal =
        livro.autor && livro.autor !== 'Autor desconhecido'
            ? livro.autor.split(',')[0].trim()
            : '';

    // 1. Se veio do Google Books: tenta detalhe do volume -> fallback na Open Library
    if (livro.origem === 'google') {
        if (livro.googleId) {
            try {
                const resp = await fetch(`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(livro.googleId)}`);
                if (resp.ok) {
                    const detalhe = await resp.json();
                    const paginas =
                        detalhe.volumeInfo?.printedPageCount ||
                        detalhe.volumeInfo?.pageCount ||
                        0;
                    if (paginas > 0) return paginas;
                }
            } catch (erro) {
                console.warn('Falha ao buscar detalhe no Google Books', erro);
            }
        }

        try {
            const params = new URLSearchParams({
                title: livro.titulo,
                limit: '3',
                fields: 'number_of_pages_median'
            });
            if (autorPrincipal) params.set('author', autorPrincipal);

            const resp = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
            if (resp.ok) {
                const dados = await resp.json();
                const encontrado = dados.docs?.find((doc) => doc.number_of_pages_median > 0);
                if (encontrado) return encontrado.number_of_pages_median;
            }
        } catch (erro) {
            console.warn('Falha no fallback de páginas via Open Library:', erro);
        }
    }

    // 2. Se veio da Open Library: tenta edição principal -> fallback no Google Books
    if (livro.origem === 'openlibrary') {
        if (livro.editionKey) {
            try {
                const resp = await fetch(
                    `https://openlibrary.org/books/${encodeURIComponent(livro.editionKey)}.json`
                );
                if (resp.ok) {
                    const edicao = await resp.json();
                    const paginas = Number(edicao.number_of_pages) || 0;
                    if (paginas > 0) return paginas;
                }
            } catch (erro) {
                console.warn('Falha ao buscar edição na Open Library:', erro);
            }
        }

        try {
            const query = autorPrincipal
                ? `intitle:${livro.titulo} inauthor:${autorPrincipal}`
                : `intitle:${livro.titulo}`;
            const resp = await fetch(
                `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=3`
            );
            if (resp.ok) {
                const dados = await resp.json();
                const encontrado = dados.items?.find(
                    (item) =>
                        item.volumeInfo?.pageCount > 0 ||
                        item.volumeInfo?.printedPageCount > 0
                );
                if (encontrado) {
                    return (
                        encontrado.volumeInfo.pageCount ||
                        encontrado.volumeInfo.printedPageCount
                    );
                }
            }
        } catch (erro) {
            console.warn('Falha no fallback de páginas via Google Books:', erro);
        }
    }

    return 0;
}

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

        botao.addEventListener('click', async () => {
            campoTitulo.value = livro.titulo;
            campoAutor.value = livro.autor;
            campoCapa.value = livro.capa;
            resultadosApi.innerHTML = '';
            buscaApiInput.value = '';

            if (livro.paginas > 0) {
                campoTotalPaginas.value = livro.paginas;
                return;
            }

            const tituloSelecionado = livro.titulo;
            campoTotalPaginas.value = '';
            campoTotalPaginas.placeholder = 'Buscando páginas...';

            const paginasExtras = await buscarTotalPaginas(livro);

            campoTotalPaginas.placeholder = '';
            if (campoTitulo.value === tituloSelecionado && !campoTotalPaginas.value) {
                campoTotalPaginas.value = paginasExtras || 0;
            }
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
                        capa: info.imageLinks?.thumbnail?.replace('http://', 'https://') || '',
                        origem: 'google',
                        googleId: item.id || ''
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
        const urlOpen = `https://openlibrary.org/search.json?q=${encodeURIComponent(termo)}&limit=5&fields=title,author_name,number_of_pages_median,cover_i,cover_edition_key`;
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
            capa: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : '',
            origem: 'openlibrary',
            editionKey: doc.cover_edition_key || ''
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
// PASSO 3: CAMADA DE DADOS (API Express + Turso)
// =========================================================
const API_URL = '/api/livros';

async function requisicaoJson(url, opcoes = {}) {
    const resposta = await fetch(url, opcoes);

    if (resposta.status === 401) {
        window.location.replace('/login.html');
        throw new Error('Sessão expirada. Redirecionando para o login...');
    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
        throw new Error(dados.erro || 'Erro ao comunicar com o servidor.');
    }

    return dados;
}

const apiLivros = {
    listar() {
        return requisicaoJson(API_URL);
    },

    criar(dados) {
        return requisicaoJson(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });
    },

    atualizar(id, dados) {
        return requisicaoJson(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });
    },

    remover(id) {
        return requisicaoJson(`${API_URL}/${id}`, {
            method: 'DELETE'
        });
    }
};



// =========================================================
// ELEMENTOS E ESTADO DA ESTANTE
// =========================================================
let listaLivros = [];
let filtroAtual = 'todos';
let termoBusca = '';

const gradeLivros = document.getElementById('gradeLivros');
const modalTitulo = document.getElementById('modalTitulo');
const buscaApiBox = document.getElementById('buscaApiBox');

const formLivro = document.getElementById('formLivro');
const btnSalvar = formLivro.querySelector('button[type="submit"]');
const campoId = document.getElementById('livroId');
const campoStatus = document.getElementById('status');
const campoPaginaAtual = document.getElementById('paginaAtual');

const formBusca = document.querySelector('.busca');
const inputBusca = document.getElementById('inputBusca');
const botoesFiltro = document.querySelectorAll('.filtro-btn');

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
// RENDERIZAÇÃO, FILTROS E BUSCA NA ESTANTE
// =========================================================
function renderizarEstante(livrosParaExibir = listaLivros) {
    if (listaLivros.length === 0) {
        gradeLivros.innerHTML = `
            <div class="estado-vazio">
                <p>Sua estante ainda está vazia. Clique em "+ Adicionar livro" para começar.</p>
            </div>
        `;
        return;
    }

    if (livrosParaExibir.length === 0) {
        gradeLivros.innerHTML = `
            <div class="estado-vazio">
                <p>Nenhum livro encontrado para esse filtro ou busca.</p>
            </div>
        `;
        return;
    }

    gradeLivros.innerHTML = livrosParaExibir
        .map((livro) => {
            const pct = calcularPorcentagem(livro.pagina_atual, livro.total_paginas);
            const capaHtml = livro.capa
                ? `<img class="capa-img" src="${escaparHtml(livro.capa)}" alt="Capa de ${escaparHtml(livro.titulo)}">`
                : `<div class="capa-placeholder">Sem capa</div>`;

            const progressoHtml =
                livro.status === 'lendo' && livro.total_paginas > 0
                    ? `
                        <div class="progresso-box">
                            <div class="barra-fundo">
                                <div class="barra-preenchida" style="width: ${pct}%;"></div>
                            </div>
                            <small>${pct}% (${livro.pagina_atual}/${livro.total_paginas} págs.)</small>
                        </div>
                    `
                    : '';

            return `
                <article class="card-livro">
                    ${capaHtml}
                    <div class="card-info">
                        <span class="badge badge-${escaparHtml(livro.status)}">${ROTULOS_STATUS[livro.status] || escaparHtml(livro.status)}</span>
                        <h2 class="livro-titulo">${escaparHtml(livro.titulo)}</h2>
                        <p class="livro-autor">${escaparHtml(livro.autor)}</p>
                        ${progressoHtml}
                        <div class="card-acoes">
                            <button type="button" class="btn-card" data-acao="editar" data-id="${Number(livro.id)}">Editar</button>
                            <button type="button" class="btn-card btn-excluir" data-acao="excluir" data-id="${Number(livro.id)}">Remover</button>
                        </div>
                    </div>
                </article>
            `;
        })
        .join('');
}

function aplicarFiltros() {
    const termo = normalizarTexto(termoBusca.trim());

    const filtrados = listaLivros.filter((livro) => {
        const bateStatus = filtroAtual === 'todos' || livro.status === filtroAtual;
        const bateBusca =
            !termo ||
            normalizarTexto(livro.titulo).includes(termo) ||
            normalizarTexto(livro.autor).includes(termo);

        return bateStatus && bateBusca;
    });

    renderizarEstante(filtrados);
}

inputBusca.addEventListener('input', () => {
    termoBusca = inputBusca.value;
    aplicarFiltros();
});

formBusca.addEventListener('submit', (evento) => {
    evento.preventDefault();
    termoBusca = inputBusca.value;
    aplicarFiltros();
});

botoesFiltro.forEach((btn) => {
    btn.addEventListener('click', () => {
        botoesFiltro.forEach((b) => b.classList.remove('ativo'));
        btn.classList.add('ativo');
        filtroAtual = btn.dataset.filtro;
        aplicarFiltros();
    });
});

async function carregarEstante() {
    try {
        listaLivros = await apiLivros.listar();
        aplicarFiltros();
    } catch (erro) {
        gradeLivros.innerHTML = `
            <div class="estado-vazio">
                <p>Não foi possível carregar os livros: ${escaparHtml(erro.message)}</p>
            </div>
        `;
    }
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
    campoPaginaAtual.value = livro.pagina_atual ?? 0;
    campoTotalPaginas.value = livro.total_paginas ?? 0;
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

    const total_paginas = Math.max(0, Number(campoTotalPaginas.value) || 0);
    let pagina_atual = Math.max(0, Number(campoPaginaAtual.value) || 0);
    const status = campoStatus.value;

    if (total_paginas > 0 && pagina_atual > total_paginas) {
        pagina_atual = total_paginas;
    }
    if (status === 'lido' && total_paginas > 0) {
        pagina_atual = total_paginas;
    }
    if (status === 'quero-ler') {
        pagina_atual = 0;
    }

    const dados = {
        titulo: campoTitulo.value.trim(),
        autor: campoAutor.value.trim(),
        status,
        pagina_atual,
        total_paginas,
        capa: campoCapa.value.trim()
    };

    btnSalvar.disabled = true;

    try {
        if (campoId.value) {
            await apiLivros.atualizar(campoId.value, dados);
        } else {
            await apiLivros.criar(dados);
        }

        modal.close();
        await carregarEstante();
    } catch (erro) {
        alert(erro.message);
    } finally {
        btnSalvar.disabled = false;
    }
});

gradeLivros.addEventListener('click', async (evento) => {
    const btn = evento.target.closest('button[data-acao]');
    if (!btn) return;

    const { acao, id } = btn.dataset;

    if (acao === 'editar') {
        const livro = listaLivros.find((l) => String(l.id) === id);
        if (livro) abrirModalEdicao(livro);
    }

    if (acao === 'excluir') {
        if (!confirm('Remover este livro da estante?')) return;

        try {
            await apiLivros.remover(id);
            await carregarEstante();
        } catch (erro) {
            alert(erro.message);
        }
    }
});


// Carrega os livros assim que a página abre
carregarEstante();

const nomeUsuarioEl = document.getElementById('nomeUsuario');
const btnSair = document.getElementById('btnSair');

async function carregarUsuarioLogado() {
    if (!nomeUsuarioEl) return;

    try {
        const resposta = await fetch('/api/auth/me');
        if (resposta.status === 401) {
            window.location.replace('/login.html');
            return;
        }
        if (!resposta.ok) return;

        const dados = await resposta.json();
        if (dados?.usuario?.nome) {
            nomeUsuarioEl.textContent = `Olá, ${dados.usuario.nome}`;
        }
    } catch {
        // Mantém a estante carregada caso haja falha momentânea ao buscar o nome
    }
}

if (btnSair) {
    btnSair.addEventListener('click', async () => {
        btnSair.disabled = true;

        try {
            const resposta = await fetch('/api/auth/logout', { method: 'POST' });
            if (!resposta.ok) {
                throw new Error('Não foi possível sair da conta.');
            }
            window.location.replace('/login.html');
        } catch (erro) {
            btnSair.disabled = false;
            alert(erro.message || 'Erro ao sair da conta. Tente novamente.');
        }
    });
}

carregarUsuarioLogado();