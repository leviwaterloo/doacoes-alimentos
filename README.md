# Doação de Alimentos

Sistema web para controlar o estoque de alimentos doados e registrar a distribuição para famílias beneficiárias. O administrador cadastra os alimentos; o beneficiário solicita a retirada e acompanha o que já retirou.

**Regra principal:** não se distribui mais do que há em estoque.

Projeto da AP2 (Desenvolvimento Web). Tecnologias: Node.js, Express, SQLite (módulo `node:sqlite`), JWT, bcrypt, HTML/CSS/JavaScript puro.

## Atores e casos de uso

| Papel | Pode |
|---|---|
| **Administrador** | cadastrar, editar e excluir alimentos; ver todas as retiradas; ver o relatório do total distribuído por alimento; redefinir a senha de um beneficiário que a esqueceu |
| **Beneficiário** | criar a própria conta; ver os alimentos; solicitar retirada; ver apenas as próprias retiradas |

Qualquer usuário logado, administrador ou beneficiário, pode alterar a própria senha.

## Como instalar e rodar

Requisitos: **Node.js 22.13 ou mais novo** (o banco SQLite vem embutido nele; confira com `node -v`) e Git. Em versões mais antigas o módulo `node:sqlite` exige uma flag e o projeto não sobe.

```bash
git clone https://github.com/leviwaterloo/doacoes-alimentos.git
cd doacoes-alimentos
npm install
cp .env.example .env      # no Windows (PowerShell): copy .env.example .env
# abra o .env e preencha os valores (veja a tabela abaixo)
npm run seed
npm start
```

Abra **http://localhost:3000**.

Para rodar os testes automáticos da API (53 verificações de status e regras): `npm run seed` e depois `npm run test:api`. Rode o seed **antes de cada execução** do teste, porque ele cria dados (como o alimento "Sal") que fariam a segunda execução falhar.

### Variáveis de ambiente (`.env`)

O arquivo `.env` não é versionado. O `.env.example` traz apenas os nomes.

| Variável | Para que serve | Exemplo |
|---|---|---|
| `PORT` | porta do servidor | `3000` |
| `DB_PATH` | arquivo do banco SQLite | `./doacoes.db` |
| `JWT_SECRET` | segredo que assina os tokens (use uma frase longa) | `uma-frase-longa-e-secreta` |
| `JWT_EXPIRES_IN` | validade do token | `2h` |

### Usuários de teste (criados pelo `npm run seed`)

| Papel | E-mail | Senha |
|---|---|---|
| Administrador | admin@doacoes.com | admin123 |
| Beneficiário | maria@doacoes.com | maria123 |
| Beneficiário | joao@doacoes.com | joao123 |

Novas contas criadas na tela de cadastro são sempre **beneficiário**. Administradores só existem pelo seed.

## Estrutura do projeto

```
src/
  routes/       camada HTTP: valida o pedido, chama o serviço, devolve o status
  services/     regras de negócio e validação de entrada
  data/         único lugar com SQL (sempre parametrizado)
  middleware/   autenticação, papéis e tratamento central de erros
  errors/       ErroDeRegra (erro com status HTTP)
public/         front end (HTML, CSS e JS) servido pelo Express
db/             schema.sql e seed.js
scripts/        teste automático da API
```

Fluxo: **rota → serviço → dados**. Nenhum SQL fica em rota.

## Contrato da API

Todas as rotas, exceto cadastro e login, exigem o cabeçalho `Authorization: Bearer <token>`.

| Método | Rota | Papel exigido | Status possíveis |
|---|---|---|---|
| POST | `/api/auth/cadastro` | público | 201, 400, 409 |
| POST | `/api/auth/login` | público | 200, 400, 401, 429 |
| PUT | `/api/auth/senha` | qualquer logado (administrador ou beneficiário) | 200, 400, 401, 404, 429 |
| GET | `/api/usuarios` | administrador | 200, 401, 403 |
| POST | `/api/usuarios/:id/redefinir-senha` | administrador | 200, 400, 401, 403, 404 |
| GET | `/api/alimentos` | qualquer logado | 200, 401 |
| GET | `/api/alimentos/:id` | qualquer logado | 200, 400, 401, 404 |
| POST | `/api/alimentos` | administrador | 201, 400, 401, 403, 409 |
| PUT | `/api/alimentos/:id` | administrador | 200, 400, 401, 403, 404, 409 |
| DELETE | `/api/alimentos/:id` | administrador | 204, 400, 401, 403, 404, 409 |
| GET | `/api/distribuicoes` | qualquer logado (administrador vê todas; beneficiário só as suas) | 200, 401 |
| GET | `/api/distribuicoes/:id` | dono da retirada ou administrador | 200, 400, 401, 403, 404 |
| POST | `/api/distribuicoes` | beneficiário | 201, 400, 401, 403, 404, 409 |
| GET | `/api/distribuicoes/relatorio/total` | administrador | 200, 401, 403 |

Corpo das requisições principais (JSON):

- Cadastro: `{ "nome": "...", "email": "...", "senha": "..." }`
- Login: `{ "email": "...", "senha": "..." }` → devolve `{ token, usuario }`
- Troca de senha: `{ "senhaAtual": "...", "novaSenha": "..." }` (o usuário vem do token); devolve `{ token }` novo, e os tokens anteriores deixam de valer
- Editar alimento (PUT): os campos do alimento mais `"estoqueEsperado"`, o estoque que a pessoa viu ao abrir a edição; se ele mudou nesse meio-tempo, responde 409
- Redefinir senha (administrador): sem corpo; devolve `{ "senhaTemporaria": "..." }` uma única vez
- Alimento: `{ "nome": "...", "unidade": "kg", "estoque": 10, "validade": "2027-12-31" }`
- Retirada: `{ "alimentoId": 1, "quantidade": 3 }` (o beneficiário vem do token, nunca do corpo)

Erros voltam como `{ "erro": "mensagem" }`.

## Modelo de dados

Três tabelas (`db/schema.sql`):

- **usuarios** (`id` PK, `nome`, `email` UNIQUE, `senha_hash`, `papel`)
- **alimentos** (`id` PK, `nome` UNIQUE, `unidade`, `estoque`, `validade`)
- **distribuicoes** (`id` PK, `beneficiario_id` FK → usuarios, `alimento_id` FK → alimentos, `quantidade`, `criada_em`)

Relações: um usuário (beneficiário) tem muitas distribuições; um alimento tem muitas distribuições.

| Restrição | O que protege |
|---|---|
| `CHECK (estoque >= 0)` em alimentos | **regra principal**: o banco recusa estoque negativo mesmo se o código falhar |
| `CHECK (quantidade > 0)` em distribuicoes | não existe retirada de zero ou negativa |
| `UNIQUE` em `usuarios.email` | dois cadastros com o mesmo e-mail, mesmo em requisições simultâneas |
| `UNIQUE` em `alimentos.nome` | alimento duplicado |
| `CHECK (papel IN (...))` | só existem os papéis administrador e beneficiário |
| `NOT NULL` nos campos obrigatórios | dados incompletos |
| `FOREIGN KEY` nas duas relações | distribuição de usuário ou alimento inexistente; alimento já distribuído não pode ser apagado |

Consultas com JOIN e agregação: `src/data/distribuicaoData.js` (JOIN de distribuições com alimentos e usuários; `SUM`/`COUNT` com `GROUP BY` no relatório).

## Regras de negócio

| Regra | Onde está |
|---|---|
| Não se distribui mais do que há em estoque (baixa atômica `UPDATE ... WHERE estoque >= ?`, na mesma transação do registro) | `src/services/distribuicaoService.js` (`solicitar`) e `src/data/alimentoData.js` (`baixarEstoque`) |
| Alimento com validade vencida não pode ser distribuído (a data é a de Brasília, não UTC) | `src/services/distribuicaoService.js` (`solicitar`) e `src/services/datas.js` |
| Editar um alimento não desfaz retiradas feitas nesse meio-tempo (o estoque só é gravado se não mudou desde que a edição foi aberta) | `src/services/alimentoService.js` (`atualizar`) e `src/data/alimentoData.js` |
| Nome de alimento e e-mail não se repetem | `src/services/alimentoService.js`, `src/services/authService.js` e `UNIQUE` no banco |
| Alimento já distribuído não pode ser excluído | `src/services/alimentoService.js` (`remover`) e `FOREIGN KEY` |
| Cadastro público sempre cria beneficiário | `src/services/authService.js` (`cadastrar`) |

Quando uma regra é violada, o serviço lança `ErroDeRegra` e o middleware central responde (ex.: 409 para estoque insuficiente).

## Medidas de segurança

- Senhas guardadas com hash bcrypt, nunca em texto puro: `src/services/authService.js`, `db/seed.js`
- Troca de senha exige a senha atual e usa o mesmo limite de tentativas do login: `src/services/authService.js` (`alterarSenha`), `src/routes/authRoutes.js`
- Senha esquecida: só o administrador redefine, apenas para beneficiários; a senha temporária é gerada com `crypto.randomInt` e só o hash vai para o banco: `src/services/usuarioService.js`
- Autenticação com JWT assinado, segredo no `.env`: `src/services/authService.js`, `src/middleware/auth.js`
- O token é conferido no banco a cada requisição: deixa de valer se o usuário for apagado ou se a senha mudar depois dele: `src/services/authService.js` (`validarSessao`)
- Dois papéis, com rotas protegidas por papel (403 sem permissão): `src/middleware/auth.js`, `src/routes/*.js`
- Proteção contra IDOR (conferência do dono do recurso): `src/services/distribuicaoService.js` (`obter`)
- O id do usuário vem do token, nunca do corpo da requisição: `src/routes/distribuicaoRoutes.js`
- Validação de toda entrada no servidor (tipo, formato, faixa): `src/services/validacao.js`
- SQL sempre parametrizado, nunca concatenado: `src/data/*.js`
- Cabeçalhos de proteção com helmet (inclui CSP, que bloqueia script inline): `src/app.js`
- Limite de tentativas no login (20 falhas por 15 minutos por IP; logins corretos não contam) e de cadastros (10 por 15 minutos por IP): `src/routes/authRoutes.js`
- Limite de tamanho do corpo das requisições (10 KB): `src/app.js`
- Mensagem igual, e mesmo tempo de resposta, para e-mail inexistente e senha errada (compara com um hash fictício): `src/services/authService.js`
- Senhas novas limitadas a 72 bytes, o que o bcrypt realmente considera: `src/services/validacao.js`
- Erros internos não vazam detalhes ao cliente, e erros do cliente (corpo grande demais, URL malformada) viram 413 e 400, não 500: `src/middleware/erros.js`
- Dados da API exibidos com `textContent`, nunca `innerHTML` (contra XSS): `public/js/api.js`, `public/js/painel.js`
- `.env`, `node_modules/` e o arquivo `.db` fora do Git: `.gitignore`

## Front end

HTML, CSS e JavaScript em `public/`, servidos pelo próprio Express, com nome de marca **Despensa Solidária**. Cada alimento aparece como uma etiqueta de prateleira com um medidor de nível, e há avisos de validade próxima e de estoque baixo. O relatório do administrador é um gráfico de barras. A tela se adapta ao celular e ao modo escuro.

- Toda tela que busca dados mostra os quatro estados (carregando, vazio, erro e sucesso) pela função `carregarLista` em `public/js/api.js`.
- Os formulários desabilitam o botão durante o envio para evitar clique duplo (`ligarFormulario`).
- Os textos vindos da API entram sempre por `textContent`.
- As fontes (Bricolage Grotesque e Figtree, licença OFL) ficam em `public/fonts/`, então o sistema não depende da internet.

## Limitações conhecidas

- O módulo `node:sqlite` ainda é marcado como experimental no Node.js; por isso aparece um aviso amarelo ao rodar, que pode ser ignorado.
- O token fica no `sessionStorage` e expira em 2 horas; não há renovação automática.
- O limite de tentativas de login fica na memória do servidor e zera ao reiniciar.
- Administradores só são criados pelo seed; não há tela para isso.
- Não há "esqueci minha senha" por e-mail: o administrador redefine a senha do beneficiário e entrega a senha temporária; o sistema não obriga a trocá-la no primeiro acesso.
- Não há edição nem cancelamento de retiradas já registradas.
- Os testes cobrem a API (`npm run test:api`); o front end foi testado manualmente.
