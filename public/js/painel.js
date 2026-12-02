/**
 * Lógica do painel (beneficiário e administrador). Camada: FRONT END.
 * A tela esconde o que o papel não pode usar, mas quem garante a permissão
 * é o servidor (rotas protegidas por papel); isto é só conveniência.
 */
const usuario = Sessao.usuario();
if (!Sessao.token() || !usuario) window.location.href = '/';

const ehAdmin = usuario && usuario.papel === 'administrador';
const $ = (id) => document.getElementById(id);

$('quem').textContent = `${usuario.nome} (${ehAdmin ? 'administrador' : 'beneficiário'})`;
$('sair').addEventListener('click', () => {
  Sessao.limpar();
  window.location.href = '/';
});

// Cada papel vê blocos diferentes
$('bloco-retirada').hidden = ehAdmin;
$('bloco-cadastro-alimento').hidden = !ehAdmin;
$('bloco-relatorio').hidden = !ehAdmin;
$('titulo-distribuicoes').textContent = ehAdmin ? 'Todas as retiradas' : 'Minhas retiradas';

let alimentosCache = [];
let editandoId = null;

// ---------- Tabelas ----------
function tabela(colunas, linhas) {
  const t = criar('table');
  const cab = criar('tr');
  colunas.forEach((c) => cab.append(criar('th', c)));
  const cabecalho = criar('thead');
  cabecalho.append(cab);
  t.append(cabecalho);
  const corpo = criar('tbody');
  linhas.forEach((l) => corpo.append(l));
  t.append(corpo);
  const div = criar('div', undefined, 'rolagem');
  div.append(t);
  return div;
}

function linhaAlimento(a) {
  const tr = criar('tr');
  const hoje = new Date().toISOString().slice(0, 10);
  const vencido = a.validade < hoje;
  tr.append(criar('td', a.nome), criar('td', String(a.estoque)), criar('td', a.unidade));
  tr.append(criar('td', vencido ? `${formatarData(a.validade)} (vencido)` : formatarData(a.validade), vencido ? 'vencido' : ''));
  if (ehAdmin) {
    const td = criar('td', undefined, 'acoes');
    const editar = criar('button', 'Editar', 'secundario');
    editar.type = 'button';
    editar.addEventListener('click', () => iniciarEdicao(a));
    const apagar = criar('button', 'Excluir', 'secundario perigo');
    apagar.type = 'button';
    apagar.addEventListener('click', () => excluir(a, apagar));
    td.append(editar, apagar);
    tr.append(td);
  }
  return tr;
}

async function carregarAlimentos() {
  const colunas = ['Alimento', 'Estoque', 'Unidade', 'Validade'].concat(ehAdmin ? ['Ações'] : []);
  alimentosCache = await carregarLista(
    $('alimentos'),
    () => api('GET', '/alimentos'),
    (lista) => tabela(colunas, lista.map(linhaAlimento)),
    'Nenhum alimento cadastrado.'
  );
  // atualiza as opções do formulário de retirada (só alimentos com estoque)
  const select = $('ret-alimento');
  select.replaceChildren();
  alimentosCache
    .filter((a) => a.estoque > 0)
    .forEach((a) => {
      const op = criar('option', `${a.nome} (${a.estoque} ${a.unidade})`);
      op.value = a.id;
      select.append(op);
    });
}

async function carregarDistribuicoes() {
  await carregarLista(
    $('distribuicoes'),
    () => api('GET', '/distribuicoes'),
    (lista) =>
      tabela(
        ['Nº', 'Alimento', 'Quantidade', 'Beneficiário', 'Data'],
        lista.map((d) => {
          const tr = criar('tr');
          tr.append(criar('td', String(d.id)), criar('td', d.alimento), criar('td', `${d.quantidade} ${d.unidade}`), criar('td', d.beneficiario), criar('td', d.criada_em));
          return tr;
        })
      ),
    ehAdmin ? 'Nenhuma retirada registrada.' : 'Você ainda não fez nenhuma retirada.'
  );
}

async function carregarRelatorio() {
  if (!ehAdmin) return;
  await carregarLista(
    $('relatorio'),
    () => api('GET', '/distribuicoes/relatorio/total'),
    (lista) =>
      tabela(
        ['Alimento', 'Total distribuído', 'Nº de retiradas'],
        lista.map((r) => {
          const tr = criar('tr');
          tr.append(criar('td', r.alimento), criar('td', `${r.total} ${r.unidade}`), criar('td', String(r.distribuicoes)));
          return tr;
        })
      ),
    'Ainda não há distribuições.'
  );
}

function recarregarTudo() {
  return Promise.all([carregarAlimentos(), carregarDistribuicoes(), carregarRelatorio()]);
}

// ---------- Beneficiário: solicitar retirada ----------
ligarFormulario($('form-retirada'), async () => {
  limparMensagem();
  try {
    const r = await api('POST', '/distribuicoes', {
      alimentoId: $('ret-alimento').value,
      quantidade: $('ret-quantidade').value,
    });
    mostrarMensagem(`Retirada registrada: ${r.quantidade} ${r.unidade} de ${r.alimento}.`, 'ok');
    $('ret-quantidade').value = '';
  } catch (e) {
    // aqui aparece, por exemplo, o 409 "Estoque insuficiente" vindo da regra do servidor
    mostrarMensagem(e.message, 'erro');
  }
  await recarregarTudo();
});

// ---------- Administrador: cadastrar, editar e excluir alimentos ----------
function iniciarEdicao(a) {
  editandoId = a.id;
  $('al-nome').value = a.nome;
  $('al-unidade').value = a.unidade;
  $('al-estoque').value = a.estoque;
  $('al-validade').value = a.validade;
  $('titulo-form-alimento').textContent = `Editando: ${a.nome}`;
  $('al-cancelar').hidden = false;
  $('form-alimento').scrollIntoView({ behavior: 'smooth' });
}
function sairDaEdicao() {
  editandoId = null;
  $('form-alimento').reset();
  $('titulo-form-alimento').textContent = 'Cadastrar alimento';
  $('al-cancelar').hidden = true;
}
$('al-cancelar').addEventListener('click', sairDaEdicao);

ligarFormulario($('form-alimento'), async () => {
  limparMensagem();
  const corpo = {
    nome: $('al-nome').value,
    unidade: $('al-unidade').value,
    estoque: $('al-estoque').value,
    validade: $('al-validade').value,
  };
  try {
    if (editandoId) await api('PUT', `/alimentos/${editandoId}`, corpo);
    else await api('POST', '/alimentos', corpo);
    mostrarMensagem(editandoId ? 'Alimento atualizado.' : 'Alimento cadastrado.', 'ok');
    sairDaEdicao();
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
  await recarregarTudo();
});

async function excluir(a, botao) {
  if (!window.confirm(`Excluir "${a.nome}"?`)) return;
  botao.disabled = true; // evita clique duplo
  limparMensagem();
  try {
    await api('DELETE', `/alimentos/${a.id}`);
    mostrarMensagem('Alimento excluído.', 'ok');
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
  await recarregarTudo();
}

recarregarTudo();
