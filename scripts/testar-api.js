/**
 * Teste automático da API: sobe o servidor e confere status e regras.
 * Uso: npm run seed && npm run test:api
 */
require('dotenv').config();
const app = require('../src/app');

let falhas = 0;
function conferir(descricao, ok) {
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${descricao}`);
  if (!ok) falhas++;
}

const servidor = app.listen(0, async () => {
  const base = `http://localhost:${servidor.address().port}/api`;
  const chamar = async (metodo, rota, corpo, token) => {
    const r = await fetch(base + rota, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const texto = await r.text();
    return { status: r.status, corpo: texto ? JSON.parse(texto) : null };
  };

  const adm = (await chamar('POST', '/auth/login', { email: 'admin@doacoes.com', senha: 'admin123' })).corpo.token;
  const maria = (await chamar('POST', '/auth/login', { email: 'maria@doacoes.com', senha: 'maria123' })).corpo.token;
  const joao = (await chamar('POST', '/auth/login', { email: 'joao@doacoes.com', senha: 'joao123' })).corpo.token;

  conferir('login com senha errada -> 401', (await chamar('POST', '/auth/login', { email: 'maria@doacoes.com', senha: 'x' })).status === 401);
  conferir('login sem corpo -> 400', (await chamar('POST', '/auth/login', {})).status === 400);
  conferir('listar alimentos sem token -> 401', (await chamar('GET', '/alimentos')).status === 401);
  conferir('listar alimentos com token -> 200', (await chamar('GET', '/alimentos', null, maria)).status === 200);
  conferir('beneficiário criar alimento -> 403', (await chamar('POST', '/alimentos', { nome: 'Sal', unidade: 'kg', estoque: 5, validade: '2027-01-01' }, maria)).status === 403);

  const novo = await chamar('POST', '/alimentos', { nome: 'Sal', unidade: 'kg', estoque: 5, validade: '2027-01-01' }, adm);
  conferir('admin criar alimento -> 201', novo.status === 201);
  conferir('nome repetido -> 409', (await chamar('POST', '/alimentos', { nome: 'Sal', unidade: 'kg', estoque: 5, validade: '2027-01-01' }, adm)).status === 409);
  conferir('estoque negativo -> 400', (await chamar('POST', '/alimentos', { nome: 'X', unidade: 'kg', estoque: -1, validade: '2027-01-01' }, adm)).status === 400);
  conferir('atualizar alimento -> 200', (await chamar('PUT', `/alimentos/${novo.corpo.id}`, { nome: 'Sal', unidade: 'kg', estoque: 6, validade: '2027-01-01' }, adm)).status === 200);
  conferir('alimento inexistente -> 404', (await chamar('GET', '/alimentos/9999', null, adm)).status === 404);

  // Regra principal: estoque
  const ok = await chamar('POST', '/distribuicoes', { alimentoId: novo.corpo.id, quantidade: 4 }, maria);
  conferir('retirar 4 de 6 -> 201', ok.status === 201);
  const alto = await chamar('POST', '/distribuicoes', { alimentoId: novo.corpo.id, quantidade: 3 }, maria);
  conferir('retirar 3 com 2 em estoque -> 409 (regra do estoque)', alto.status === 409);
  conferir('estoque ficou em 2', (await chamar('GET', `/alimentos/${novo.corpo.id}`, null, adm)).corpo.estoque === 2);
  conferir('quantidade zero -> 400', (await chamar('POST', '/distribuicoes', { alimentoId: novo.corpo.id, quantidade: 0 }, maria)).status === 400);
  conferir('admin solicitar -> 403', (await chamar('POST', '/distribuicoes', { alimentoId: novo.corpo.id, quantidade: 1 }, adm)).status === 403);

  // Regra 2: validade
  const velho = await chamar('POST', '/alimentos', { nome: 'Leite vencido', unidade: 'litro', estoque: 5, validade: '2020-01-01' }, adm);
  conferir('alimento vencido -> 409 (regra da validade)', (await chamar('POST', '/distribuicoes', { alimentoId: velho.corpo.id, quantidade: 1 }, maria)).status === 409);

  // IDOR
  conferir('dono vê a própria distribuição -> 200', (await chamar('GET', `/distribuicoes/${ok.corpo.id}`, null, maria)).status === 200);
  conferir('outro beneficiário trocando o id -> 403 (IDOR)', (await chamar('GET', `/distribuicoes/${ok.corpo.id}`, null, joao)).status === 403);
  conferir('admin vê qualquer uma -> 200', (await chamar('GET', `/distribuicoes/${ok.corpo.id}`, null, adm)).status === 200);
  const lista = await chamar('GET', '/distribuicoes', null, joao);
  conferir('lista do João só tem as dele', lista.corpo.every((d) => d.beneficiario === 'João Beneficiário'));

  // Relatório (agregação)
  conferir('relatório como admin -> 200', (await chamar('GET', '/distribuicoes/relatorio/total', null, adm)).status === 200);
  conferir('relatório como beneficiário -> 403', (await chamar('GET', '/distribuicoes/relatorio/total', null, maria)).status === 403);

  // Remoção
  conferir('remover alimento já distribuído -> 409', (await chamar('DELETE', `/alimentos/${novo.corpo.id}`, null, adm)).status === 409);
  conferir('remover alimento sem uso -> 204', (await chamar('DELETE', `/alimentos/${velho.corpo.id}`, null, adm)).status === 204);

  // Cadastro
  const email = `teste${Date.now()}@x.com`;
  conferir('cadastro -> 201', (await chamar('POST', '/auth/cadastro', { nome: 'Novo Usuário', email, senha: 'abc123' })).status === 201);
  conferir('cadastro repetido -> 409', (await chamar('POST', '/auth/cadastro', { nome: 'Novo Usuário', email, senha: 'abc123' })).status === 409);
  // Troca de senha (com a conta recém-criada, para não mexer nos usuários do seed)
  const tk = (await chamar('POST', '/auth/login', { email, senha: 'abc123' })).corpo.token;
  conferir('trocar senha sem login -> 401', (await chamar('PUT', '/auth/senha', { senhaAtual: 'abc123', novaSenha: 'xyz789' })).status === 401);
  conferir('trocar senha com a atual errada -> 400', (await chamar('PUT', '/auth/senha', { senhaAtual: 'errada', novaSenha: 'xyz789' }, tk)).status === 400);
  conferir('nova senha curta demais -> 400', (await chamar('PUT', '/auth/senha', { senhaAtual: 'abc123', novaSenha: '123' }, tk)).status === 400);
  conferir('nova senha igual à atual -> 400', (await chamar('PUT', '/auth/senha', { senhaAtual: 'abc123', novaSenha: 'abc123' }, tk)).status === 400);
  conferir('trocar senha -> 204', (await chamar('PUT', '/auth/senha', { senhaAtual: 'abc123', novaSenha: 'xyz789' }, tk)).status === 204);
  conferir('senha antiga deixa de valer -> 401', (await chamar('POST', '/auth/login', { email, senha: 'abc123' })).status === 401);
  conferir('senha nova passa a valer -> 200', (await chamar('POST', '/auth/login', { email, senha: 'xyz789' })).status === 200);
  conferir('token falso -> 401', (await chamar('GET', '/alimentos', null, 'abc.def.ghi')).status === 401);
  conferir('rota da API inexistente -> 404', (await chamar('GET', '/nada', null, adm)).status === 404);

  console.log(falhas === 0 ? '\nTodos os testes passaram.' : `\n${falhas} teste(s) falharam.`);
  servidor.close();
  process.exit(falhas === 0 ? 0 : 1);
});
