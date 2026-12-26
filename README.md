# 📚 Minha Estante

Aplicação web full-stack para organização e gerenciamento pessoal de leituras, com autenticação segura, persistência em banco de dados em nuvem e recuperação de senha via e-mail.

🔗 **Acesse o projeto online:** [https://minha-estante-steel.vercel.app/login.html](https://minha-estante-steel.vercel.app/login.html)

## ✨ Funcionalidades

* **Cadastro e Login** com senhas criptografadas (`bcryptjs`).

* **Sessão Segura** utilizando JWT armazenado em cookies `HttpOnly`, `SameSite=Lax` e `Secure` em produção.

* **Proteção de Rotas e Páginas** impedindo o acesso à estante sem autenticação válida (com `Cache-Control: no-store`).

* **Recuperação de Senha** com geração de código numérico de 6 dígitos (armazenado como hash), validade de 15 minutos, cooldown de 60 segundos entre envios e envio via SMTP do Gmail (`nodemailer`).

* **Gerenciamento de Livros** integrado a um banco de dados remoto no **Turso**.

* **Deploy Serverless** pronto para a **Vercel**.

## 🛠️ Tecnologias Utilizadas

* **Back-end:** Node.js (ES Modules), Express 5

* **Banco de Dados:** [Turso](https://turso.tech/) (`@libsql/client`)

* **Autenticação & Segurança:** `jsonwebtoken`, `bcryptjs`, `cookie-parser`

* **Envio de E-mails:** `nodemailer` (SMTP do Gmail com Senha de App)

* **Variáveis de Ambiente:** `dotenv`

* **Hospedagem:** [Vercel](https://vercel.com/)

## 📂 Estrutura do Projeto

```
minha-estante/
├── api/
│   └── index.js          # Entrypoint serverless para a Vercel
├── backend/
│   ├── auth.js           # Rotas de cadastro, login, logout e recuperação de senha
│   ├── authMiddleware.js # Middleware de validação do JWT
│   ├── db.js             # Conexão com o banco de dados Turso
│   ├── email.js          # Configuração e envio de e-mails via Nodemailer (Gmail)
│   └── livros.js         # Rotas de gerenciamento dos livros
├── public/
│   ├── css/              # Folhas de estilo públicas
│   └── js/               # Scripts do front-end
├── views/
│   ├── index.html        # Página principal (protegida)
│   └── login.html        # Página de login/cadastro
├── server.js             # Configuração do servidor Express (local e export para Vercel)
├── vercel.json           # Regras de roteamento e inclusão de arquivos na Vercel
├── package.json
└── .env                  # Variáveis de ambiente locais (não versionado)

```

## ⚙️ Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto com base nas variáveis abaixo (e cadastre as mesmas chaves no painel da Vercel em **Settings → Environment Variables**):

```
TURSO_DATABASE_URL=libsql://seu-banco.turso.io
TURSO_AUTH_TOKEN=seu_token_do_turso
JWT_SECRET=um_segredo_longo_e_aleatorio
EMAIL_REMETENTE=seuemail@gmail.com
EMAIL_SENHA_APP=suasenhadeapp16letras
EMAIL_NOME=Minha Estante

```

> **Atenção:**
>
> * Para o envio de e-mails com o Gmail, é necessário ativar a **Verificação em 2 etapas** na Conta Google e gerar uma **Senha de app** de 16 caracteres (coloque tudo junto, sem espaços).
>
> * Em produção (na Vercel), adicione também `NODE_ENV=production` para ativar a flag `secure` nos cookies de sessão sobre HTTPS.
>
> * **Nunca** faça commit do arquivo `.env`.

## 🚀 Como Rodar Localmente

1. **Clone o repositório:**

   ```
   git clone https://github.com/marcusjrofc/minha-estante.git
   cd minha-estante
   
   ```

2. **Instale as dependências:**

   ```
   npm install
   
   ```

3. **Configure o arquivo `.env`** conforme a seção acima.

4. **Inicie o servidor:**

   ```
   npm start
   
   ```

5. Acesse `http://127.0.0.1:3000` no navegador.

## ☁️ Deploy na Vercel

O projeto já está configurado com `api/index.js` e `vercel.json`:

1. Importe o repositório na Vercel.

2. Em **Build and Output Settings**, configure:

   * **Framework Preset:** `Other`

   * **Build Command:** *(deixe vazio)*

   * **Output Directory:** `public`

3. Cadastre todas as variáveis de ambiente (incluindo `NODE_ENV=production`).

4. Clique em **Deploy**.

> **Dica:** Para que o site fique acessível a qualquer pessoa sem pedir login da Vercel, use sempre o **domínio principal de Produção** (`*.vercel.app`) e desative a opção **Vercel Authentication** em *Settings → Deployment Protection*.

## 🔌 Principais Rotas da API

| Método | Rota | Descrição | 
| ----- | ----- | ----- | 
| `GET` | `/api/health` | Verifica o status da API | 
| `POST` | `/api/auth/cadastro` | Cria uma nova conta de usuário | 
| `POST` | `/api/auth/login` | Autentica o usuário e define o cookie de sessão | 
| `POST` | `/api/auth/logout` | Encerra a sessão e limpa o cookie | 
| `GET` | `/api/auth/me` | Retorna os dados do usuário autenticado | 
| `POST` | `/api/auth/esqueci-senha` | Gera e envia o código de recuperação de 6 dígitos | 
| `POST` | `/api/auth/redefinir-senha` | Valida o código e atualiza a senha do usuário | 
| `*` | `/api/livros` | Rotas protegidas para gerenciamento da estante | 

## 📝 Licença

Este projeto está sob a licença ISC.