# 🍎 Fruits — Sistema Web para Hortifrúti

Projeto desenvolvido para a disciplina de **Engenharia de Software**, consistindo em uma aplicação web completa para um hortifrúti, com catálogo público de produtos, gerenciamento de carrinho com finalização de pedidos via WhatsApp e painel administrativo protegido para gestão de estoque e produtos.

## 🔗 Links Importantes

* **Protótipo no Figma:** [Acessar Protótipo no Figma](https://www.figma.com/design/blfoN4jIrqqdfyTWIizAKC/Fruits?node-id=138-338&t=b0VRMtnDia5Op9tl-0) *(consulte o arquivo `Link do Figma/Link` no repositório)*

* **Aplicação em Produção (Vercel):** [Acessar Sistema Online](COLE_AQUI_O_LINK_DA_VERCEL)

## 🎯 Funcionalidades

### 🛒 Área Pública (Cliente)

* **Catálogo Dinâmico:** Listagem de produtos disponíveis em tempo real, carregados diretamente do banco de dados.

* **Carrinho de Compras:** Adição, remoção e ajuste de quantidades de itens com cálculo automático do valor total.

* **Finalização via WhatsApp:** Geração automática do resumo do pedido pronto para envio à loja.

* **Páginas Institucionais:** Informações sobre a loja, serviços (entrega e retirada) e contato.

### 🔐 Área Administrativa (Lojista)

* **Autenticação Segura:** Login protegido com Supabase Auth e validação dupla via tabela `admins`.

* **Proteção de Rotas e Dados:** Controle de acesso no servidor e políticas de **Row Level Security (RLS)** no banco de dados.

* **Gestão de Produtos (CRUD):** Cadastro, edição, controle de disponibilidade e exclusão de produtos no catálogo.

## 🛠️ Tecnologias Utilizadas

* **Frontend & Backend:** [Next.js](https://nextjs.org/) (App Router) com TypeScript

* **Banco de Dados & Autenticação:** [Supabase](https://supabase.com/) (PostgreSQL, Auth e RLS)

* **Testes Unitários:** [Vitest](https://vitest.dev/)

* **Testes Sistêmicos (E2E):** [Playwright](https://playwright.dev/)

* **Prototipação:** [Figma](https://www.figma.com/)

* **Hospedagem / Deploy:** [Vercel](https://vercel.com/)

## 📂 Estrutura do Repositório

```
fruits/
├── Arquitetura do Sistema/   # Documentação da arquitetura adotada no projeto
├── Diagramas/                # Diagramas UML (Atividades e Classes)
├── Link do Figma/            # Link de acesso ao protótipo de interfaces
├── Requisitos/               # Documentação de Requisitos (v1.0 e v2.0)
├── fruits-app/               # Código-fonte da aplicação Next.js
│   ├── public/               # Arquivos estáticos e ícones
│   ├── src/
│   │   ├── app/
│   │   │   ├── admin/        # Login e Painel Administrativo
│   │   │   └── loja/         # Catálogo público, carrinho e páginas institucionais
│   │   └── lib/              # Integração com Supabase, autenticação e regras de produtos
│   └── supabase/             # Script SQL de criação de tabelas e políticas (schema.sql)
└── README.md
```

## 🚀 Como Executar o Projeto Localmente

### Pré-requisitos

* [Node.js](https://nodejs.org/) (versão 18 ou superior)

* Uma conta e um projeto configurado no [Supabase](https://supabase.com/)

### 1. Clonar o repositório

```bash
git clone https://github.com/pedro-maciel-21/fruits.git
cd fruits/fruits-app
```

### 2. Instalar as dependências

```bash
npm install
```

### 3. Configurar o banco de dados (Supabase)

1. No painel do Supabase, acesse o **SQL Editor**.

2. Execute o script localizado em `fruits-app/supabase/schema.sql` para criar as tabelas (`produtos` e `admins`) e as políticas de segurança (RLS).

3. Crie um usuário administrador em **Authentication > Users** e insira o ID correspondente na tabela `public.admins`.

### 4. Configurar as variáveis de ambiente

Crie um arquivo `.env.local` na raiz da pasta `fruits-app/` com as credenciais do seu projeto Supabase *(sem o prefixo `NEXT_PUBLIC_`, pois são lidas exclusivamente pelo servidor)*:

```env
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_ANON_KEY=sua-chave-publica-aqui
```

### 5. Iniciar a aplicação

```bash
npm run dev
```

Acesse a loja em `http://localhost:3000` e o painel administrativo em `http://localhost:3000/admin`.

## 🧪 Testes (Unitários e Sistêmicos)

O projeto conta com testes automatizados em duas camadas, utilizando **Vitest** para testes unitários e **Playwright** para testes sistêmicos (E2E).

### Preparação do ambiente de testes

Dentro da pasta `fruits-app/`, instale as dependências e o navegador Chromium utilizado pelo Playwright:

```bash
npm install
npx playwright install chromium
```

### Executar os testes unitários (Vitest)

```bash
npm run test:unit
```

Para gerar o relatório de execução dos testes unitários em HTML:

```bash
npx vitest run --reporter=html
```

### Executar os testes sistêmicos / E2E (Playwright)

```bash
npm run test:e2e
```

## 👥 Equipe & Disciplina

* **Disciplina:** Engenharia de Software

* **Docente:** *(Inserir nome da professora)*

* **Integrantes:**

  * *Pedro Maciel*

  * *Caio Livium*