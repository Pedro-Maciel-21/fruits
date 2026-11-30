# Relatório de Testes — Sistema Fruits (Hortifruti)

Projeto: venda online de frutas, legumes e verduras — Quixeramobim/CE
Base de requisitos: *Requisitos Hortifruti 2.0* (24 RF, 8 RNF, 6 RN, 7 RU)
Data da execução: 29/11/2026

---

## 1. Resumo

| Item | Resultado |
|---|---|
| Ferramenta de testes unitários | **Vitest 5.1.2** (+ Testing Library, jsdom) |
| Ferramenta de testes de sistema (automatizados) | **Playwright 1.65.1** (Chromium) |
| Testes unitários | **108 aprovados / 108** (1ª execução: 95 de 103; 8 falhas) |
| Cobertura dos testes unitários | 84,8 % instruções · 84,3 % ramos · 87,1 % linhas |
| Testes de sistema | **82 aprovados / 82** |
| Requisitos exercitados nos testes de sistema | **21 de 32** (RF + RNF) = **65,6 %** (meta: 50 %) |
| Defeitos reais encontrados e corrigidos | **5** (BUG-01 a BUG-05) |

---

## 2. Como executar

```bash
npm install
npx playwright install chromium        # uma vez, para os testes de sistema

npm run test:unit                      # unitários + cobertura  -> docs/testes/cobertura/index.html
npm run test:e2e                       # build + testes de sistema -> docs/testes/relatorio-e2e/index.html
```

Os testes de sistema **não usam o seu Supabase real**: sobem um servidor falso local
(`tests/e2e/mock-supabase.mjs`, porta 54321) que imita Auth, tabela `produtos` com as regras de acesso (RLS),
função `is_admin()` e Storage. O `playwright.config.ts` sobrescreve as variáveis de ambiente, então
nenhum dado real é lido ou alterado.

---

## 3. Testes unitários (Vitest)

| Arquivo | O que testa | Testes |
|---|---|---|
| `validacao.test.ts` | nome, preço, tipo real da imagem (bytes), caminho da foto no Storage | 36 |
| `actions.test.ts` | login, logout, cadastrar/editar/ocultar/remover produto (com Supabase simulado) | 26 |
| `carrinho.test.tsx` | adicionar, quantidade, remover, total, mensagem do pedido (WhatsApp), pagamento e troco | 21 |
| `env.test.ts` | leitura das variáveis do Supabase (nomes antigos/novos, aspas, prioridade) | 6 |
| `produtos.test.ts` | listagem do catálogo (só ativos, conversão, erros) | 6 |
| `proxy.test.ts` | bloqueio de `/admin/dashboard` sem login | 5 |
| `cookies.test.ts` | flags de segurança do cookie de sessão | 5 |
| `header.test.tsx` | menu, página ativa, botão do carrinho | 3 |
| **Total** | | **108** |

O carrinho foi testado **sem ser alterado** (conforme combinado: a parte do carrinho não muda).

Evidências (texto completo da execução):
- `evidencias/01-unitarios-ANTES-das-correcoes.txt` → 8 falhas
- `evidencias/02-unitarios-DEPOIS-das-correcoes.txt` → 108 aprovados + tabela de cobertura
- `cobertura/index.html` → relatório de cobertura navegável

---

## 4. Defeitos encontrados e corrigidos

### BUG-01 — Preço inválido era aceito pelo servidor (RF023) — achado nos testes unitários
- **Sintoma:** preço **vazio**, só com espaços ou ausente era gravado como **R$ 0,00**. Também eram aceitos `1e3` (virava R$ 1000), `0x10` (virava R$ 16) e preço zero; `1.005` era arredondado em silêncio.
- **Por que importa:** o navegador impede preço vazio, mas quem chama a ação diretamente (ou desativa a validação) cadastrava produto de graça.
- **Evidência (antes):** 7 testes falhando em `01-unitarios-ANTES...txt` (`rejeita preço vazio`, `só com espaços`, `ausente`, `notação científica`, `zero`, `mais de 2 casas`, e o equivalente em `actions.test.ts`).
- **Correção:** `src/lib/validacao.ts` passou a aceitar só o formato `0` a `99999,99` com até 2 casas decimais (`7`, `7,5`, `7.50`) e maior que zero.
- **Evidência (depois):** `02-unitarios-DEPOIS...txt` → todos aprovados. Reforçado pelo teste de sistema *"o servidor rejeita preço vazio mesmo se a validação do navegador for burlada"*.

### BUG-02 — Erro ao apagar a foto antiga de URL malformada (RF023) — testes unitários
- **Sintoma:** uma URL de imagem com `%` inválido gerava `URIError: URI malformed` e **derrubava a ação** depois de o produto já ter sido salvo.
- **Correção:** `caminhoNoBucket` trata a exceção e devolve `null`.
- **Evidência:** teste `não quebra com URL malformada (%)` falhava antes e passa depois.

### BUG-03 — Formulário apagava o que o dono digitou após um erro (RF023) — teste de sistema
- **Sintoma:** ao enviar uma foto inválida (ou qualquer erro de validação no servidor), o React limpava **nome, preço e a foto escolhida**. O dono precisava digitar tudo de novo.
- **Evidência (antes):** `evidencias/04-e2e-RODADA2...txt` — `Expected: "Uva Rubi"  Received: ""`.
- **Correção:** o formulário passou a enviar por `onSubmit` (em vez de `action=`), o que impede a limpeza automática; só limpa quando o cadastro dá certo (`PainelProdutos.tsx`).
- **Evidência (depois):** `evidencias/05-e2e-DEPOIS...txt` — teste aprovado.

### BUG-04 — Cookie de sessão do administrador sem `HttpOnly` e sem `Secure` (RNF007) — teste de sistema
- **Sintoma:** o cookie `sb-…-auth-token` podia ser lido por JavaScript da página. Se algum dia houvesse uma falha de XSS, a sessão do dono poderia ser roubada.
- **Evidência (antes):** `cookie sb-127-auth-token deveria ser HttpOnly — Expected: true, Received: false`.
- **Correção:** novo `src/lib/supabase/cookies.ts` aplica `HttpOnly`, `SameSite=Lax` e `Secure` (em produção) a todos os cookies de sessão, usado em `server.ts` e `proxy.ts`.
- **Evidência (depois):** teste de sistema + 5 testes unitários (`cookies.test.ts`) aprovados.

### BUG-05 — Erro de pré-renderização no servidor ao abrir `/admin/dashboard` — observado no log dos testes de sistema
- **Sintoma:** o log do servidor registrava `Route "/admin/dashboard": Next.js encountered the unstable value Date.now() while prerendering` a cada acesso (a tela funcionava, mas o erro poluía o log de produção).
- **Correção:** `await connection()` no início do painel, marcando-o como sempre renderizado no momento do pedido.
- **Evidência (depois):** `05-e2e-DEPOIS...txt` tem **0** ocorrências do erro.

### Falhas que eram erros do meu script de teste (não do sistema)
Na 1ª execução de sistema (`03-e2e-ANTES...txt`) houve 16 falhas; **15 eram defeitos do script**, corrigidos em seguida (`04-e2e-RODADA2...txt`: 80 aprovados, 2 falhas — exatamente BUG-03 e BUG-04):
1. seletor `link "Produtos"` também casava com o botão "Ver nossos produtos" → usado `exact: true`;
2. `role="alert"` também casava com o anunciador de rota do Next → seletor restrito ao `<p role="alert">`;
3. o campo de preço (`type=number`) não aceita vírgula no Chromium em inglês → os testes digitam `9.90` (a vírgula é validada nos testes unitários).

---

## 5. Testes de sistema (Playwright) — 82 testes

| Arquivo | Foco | Testes |
|---|---|---|
| `01-catalogo.spec.ts` | catálogo, informações, disponibilidade, navegação | 7 |
| `02-carrinho.spec.ts` | adicionar, quantidade, remover, revisão, persistência entre páginas | 8 |
| `03-pedido.spec.ts` | retirada/entrega, pagamento, troco, conteúdo do pedido | 10 |
| `04-admin.spec.ts` | login/logout, cadastrar/editar/ocultar/remover, segurança, RLS | 22 |
| `05-nao-funcionais.spec.ts` | tempo de carregamento, responsividade, segurança, senhas | 35 |
| **Total** | | **82** |

Evidências: `relatorio-e2e/index.html` (relatório navegável), `e2e-junit.xml`,
`evidencias/05-e2e-DEPOIS-das-correcoes.txt` e **21 capturas de tela** em `evidencias/prints/`
(celular 360 px, tablet 768 px e desktop 1280 px de todas as páginas, da sacola e do painel).

### 5.1 Matriz de rastreabilidade (todos os 32 requisitos RF + RNF)

| ID | Requisito | Situação | Testes (sistema = Playwright · unit = Vitest) |
|---|---|---|---|
| RF001 | Cadastro de conta | Não coberto — o doc diz "vendedor"; a conta do dono é criada no Supabase e o cliente não tem conta (decisão do projeto) | — |
| RF002 | Login | ✅ Aprovado | 6 sistema · unit ✔ |
| RF003 | Logout | ✅ Aprovado | 2 sistema · unit ✔ |
| RF004 | Acesso ao catálogo | ✅ Aprovado | 2 sistema · unit ✔ |
| RF005 | Informações do produto | ✅ Aprovado | 2 sistema · unit ✔ |
| RF006 | Disponibilidade | ✅ Aprovado | 2 sistema · unit ✔ |
| RF007 | Adicionar ao carrinho | ✅ Aprovado | 1 sistema · unit ✔ |
| RF008 | Alterar quantidade | ✅ Aprovado | 2 sistema · unit ✔ |
| RF009 | Remover do carrinho | ✅ Aprovado | 3 sistema · unit ✔ |
| RF010 | Revisão do carrinho | ✅ Aprovado | 2 sistema · unit ✔ |
| RF011 | Cadastro de endereço | ❌ Não implementado (endereço é um campo de texto livre) | — |
| RF012 | Edição de endereço | ❌ Não implementado | — |
| RF013 | Remoção de endereço | ❌ Não implementado | — |
| RF014 | Modalidade de recebimento | ⚠️ Parcial — vazio = retirada, preenchido = entrega (passa); não há escolha explícita | 2 sistema · unit ✔ |
| RF015 | Validação da área de entrega | ❌ Não implementado | — |
| RF016 | Forma de pagamento | ✅ Aprovado | 1 sistema · unit ✔ |
| RF017 | Informação de troco | ✅ Aprovado | 2 sistema · unit ✔ |
| RF018 | Pagamento online via PIX | ❌ Não implementado | — |
| RF019 | Apresentação da chave PIX | ❌ Não implementado | — |
| RF020 | Cartão no recebimento | ✅ Aprovado | 1 sistema · unit ✔ |
| RF021 | Confirmação da encomenda | ⚠️ Parcial — revisa itens, total e pagamento antes de enviar (passa); sem tela de confirmação | 2 sistema · unit ✔ |
| RF022 | Realização do pedido | ❌ Não atendido — o pedido vai ao WhatsApp; não é gravado nem recebe número | — |
| RF023 | Cadastrar produto | ✅ Aprovado (inclui editar e remover) | 10 sistema · unit ✔ |
| RF024 | Indisponibilizar produto | ✅ Aprovado | 1 sistema · unit ✔ |
| RNF001 | Compatibilidade com navegadores | Não coberto — só havia Chromium disponível | — |
| RNF002 | Carregamento ≤ 3 s | ✅ Aprovado (as 6 páginas carregam em 120–210 ms em localhost) | 6 sistema · unit — |
| RNF003 | Proteção de senhas | ✅ Aprovado (a senha não aparece em cookie, HTML, storage nem URL; o armazenamento seguro é do Supabase Auth) | 3 sistema · unit — |
| RNF004 | Usabilidade | Não coberto — exige teste com usuários | — |
| RNF005 | Disponibilidade Web | Não coberto — depende da hospedagem | — |
| RNF006 | Responsividade | ✅ Aprovado (3 larguras × todas as páginas, sacola e painel) | 22 sistema · unit — |
| RNF007 | Segurança da comunicação | ✅ Aprovado (HSTS, cabeçalhos, cookie seguro, navegador não fala com o banco) | 4 sistema · unit ✔ |
| RNF008 | Integridade dos pedidos | ✅ Aprovado (itens, quantidades, total, acentos e emojis chegam íntegros) | 2 sistema · unit ✔ |

*Um teste que cita dois requisitos (ex.: `[RF008][RF009]`) é contado nos dois; por isso a soma da coluna passa de 82.*

**Cobertura de requisitos:** 21 de 32 requisitos foram exercitados (65,6 %): 19 passam integralmente e 2 (RF014, RF021) passam na parte implementada. Mesmo contando só os 19 integrais, são 59 %.

### 5.2 Testes extras (além dos requisitos numerados)
- Proteção contra XSS: nome de produto com HTML/script é exibido como texto.
- Banco protegido (RLS): visitante anônimo não consegue inserir, alterar nem apagar produtos pela API.
- Upload: arquivo de texto disfarçado de `.jpg` é recusado; foto acima de 2 MB é recusada.
- Mensagem de login idêntica para senha errada, e-mail inexistente e usuário que não é admin (não revela quem tem conta).
- Depois de sair, o botão Voltar do navegador não reabre o painel.

---

## 6. Limitações (leia antes de entregar)

1. **Banco simulado:** os testes de sistema usam um Supabase falso. Eles validam o comportamento do site, mas **não** validam o seu projeto Supabase real (por exemplo, se o `schema.sql` foi rodado). As regras de acesso do banco (RLS) foram simuladas com o mesmo comportamento esperado do `schema.sql`; a validação final delas no Supabase real deve ser feita manualmente.
2. **Só Chromium:** RNF001 (outros navegadores) não foi testado. No Playwright basta acrescentar `firefox` e `webkit` em `projects` e rodar `npx playwright install`.
3. **Rede local:** os tempos de carregamento (RNF002) foram medidos em localhost, sem latência de internet real.
4. **Imagens externas:** o ambiente de teste não tinha internet, então as fotos do Unsplash (Home e Sobre) não carregaram nas capturas. Isso não ocorre no uso normal.
5. **Requisitos não implementados** (seção 5.1) foram listados e **não** foram maquiados como aprovados.
6. **Ambiguidade no documento de requisitos:** RN003 diz "apresentar somente produtos disponíveis", enquanto a história US02 pede selo "Indisponível" e botão desativado. O sistema segue RN003/RF006 (produto indisponível não aparece).
