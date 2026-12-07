/**
 * Lógica do painel (beneficiário e administrador). Camada: FRONT END.
 * A tela esconde o que o papel não pode usar, mas quem garante a permissão
 * é o servidor (rotas protegidas por papel); isto é só conveniência.
 */
const usuario = Sessao.usuario();
if (!Sessao.token() || !usuario) window.location.href = '/';

const ehAdmin = usuario && usuario.papel === 'administrador';
const $ = (id) => document.getElementById(id);
const DIAS_AVISO_VALIDADE = 30; // validade próxima: avisar com até 30 dias

let alimentosCache = [];
let editandoId = null;
let editandoEstoque = null; // estoque que a pessoa viu ao abrir a edição (evita desfazer retiradas)

// ---------- Cabeçalho e textos por papel ----------
const primeiroNome = usuario.nome.split(' ')[0];
const hora = new Date().getHours();
const cumprimento = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
$('saudacao').textContent = `${cumprimento}, ${primeiroNome}.`;
$('apoio').textContent = ehAdmin
  ? 'Acompanhe o estoque, cadastre doações e veja o que já foi distribuído.'
  : 'Veja o que há na despensa e solicite a sua retirada.';
$('quem-nome').textContent = usuario.nome;
$('quem-papel').textContent = ehAdmin ? 'Administrador' : 'Beneficiário';
$('avatar').textContent = primeiroNome.charAt(0).toUpperCase();
$('sair').addEventListener('click', () => {
  Sessao.limpar();
  window.location.href = '/';
});

// Cada papel vê blocos diferentes
$('form-retirada').hidden = ehAdmin;
$('form-alimento').hidden = !ehAdmin;
$('bloco-relatorio').hidden = !ehAdmin;
$('bloco-beneficiarios').hidden = !ehAdmin;
$('titulo-distribuicoes').textContent = ehAdmin ? 'Todas as retiradas' : 'Minhas retiradas';

// ---------- Auxiliares ----------
/** @returns {string} a data de hoje no formato AAAA-MM-DD */
function hojeISO() {
  // data de Brasília (igual ao servidor), não UTC: depois das 21h o UTC já é o dia seguinte
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

/**
 * Quantos dias faltam para a validade (negativo se já venceu).
 * @param {string} validade AAAA-MM-DD
 * @returns {number}
 */
function diasParaVencer(validade) {
  return Math.round((new Date(`${validade}T00:00:00Z`) - new Date(`${hojeISO()}T00:00:00Z`)) / 86400000);
}

/**
 * Formata a data/hora gravada pelo SQLite (UTC) no horário local da pessoa.
 * @param {string} texto "AAAA-MM-DD HH:MM:SS"
 * @returns {string}
 */
function formatarDataHora(texto) {
  const d = new Date(`${texto.replace(' ', 'T')}Z`);
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Monta uma tabela com cabeçalho e linhas já prontas. */
function tabela(colunas, linhas) {
  const t = criar('table');
  const cab = criar('tr');
  colunas.forEach((c) => cab.append(criar('th', c)));
  const cabecalho = criar('thead');
  cabecalho.append(cab);
  const corpo = criar('tbody');
  linhas.forEach((l) => corpo.append(l));
  t.append(cabecalho, corpo);
  const div = criar('div', undefined, 'rolagem');
  div.append(t);
  return div;
}

/** Faz uma animação de "encher" depois que o elemento já está na página. */
function animarNivel(elemento, propriedade, valor) {
  requestAnimationFrame(() => requestAnimationFrame(() => { elemento.style[propriedade] = valor; }));
}

// ---------- Resumo ----------
function desenharResumo(alimentos, distribuicoes) {
  const hoje = hojeISO();
  const itens = [];
  itens.push([String(alimentos.length), 'tipos de alimento']);
  if (ehAdmin) {
    const vencendo = alimentos.filter((a) => diasParaVencer(a.validade) <= DIAS_AVISO_VALIDADE).length;
    itens.push([String(alimentos.filter((a) => a.estoque === 0).length), 'esgotados']);
    itens.push([String(vencendo), `vencidos ou vencendo em ${DIAS_AVISO_VALIDADE} dias`, vencendo > 0]);
    itens.push([String(distribuicoes.length), 'retiradas registradas']);
  } else {
    const disponiveis = alimentos.filter((a) => a.estoque > 0 && a.validade >= hoje).length;
    itens.push([String(disponiveis), 'disponíveis para retirar']);
    itens.push([String(distribuicoes.length), 'retiradas feitas por você']);
  }
  $('resumo').replaceChildren(
    ...itens.map(([numero, texto, atencao]) => {
      const bloco = criar('div', undefined, atencao ? 'atencao' : '');
      bloco.append(criar('strong', numero), criar('span', texto));
      return bloco;
    })
  );
}

// ---------- Despensa (etiquetas com medidor) ----------
function etiquetaAlimento(a, maior) {
  const dias = diasParaVencer(a.validade);
  const vencido = dias < 0;
  const esgotado = a.estoque === 0;
  const nivel = maior > 0 ? Math.max(a.estoque / maior, esgotado ? 0 : 0.06) : 0;
  const baixo = !esgotado && a.estoque / maior <= 0.25;

  const card = criar('article', undefined, `etiqueta ${esgotado || vencido ? 'critico' : baixo ? 'baixo' : ''}`);

  const info = criar('div', undefined, 'info');
  info.append(criar('h3', a.nome));
  const est = criar('div', String(a.estoque), 'estoque');
  est.append(criar('small', a.unidade));
  info.append(est);
  if (vencido) info.append(criar('span', `Vencido em ${formatarData(a.validade)}`, 'selo erro'));
  else if (esgotado) info.append(criar('span', 'Esgotado', 'selo erro'));
  else if (dias <= DIAS_AVISO_VALIDADE) info.append(criar('span', dias === 0 ? 'Vence hoje' : `Vence em ${dias} dia${dias === 1 ? '' : 's'}`, 'selo alerta'));
  else if (baixo) info.append(criar('span', 'Estoque baixo', 'selo alerta'));
  else info.append(criar('span', `Validade ${formatarData(a.validade)}`, 'selo ok'));

  // medidor de nível: começa vazio e enche depois de entrar na página
  const medidor = criar('div', undefined, 'medidor');
  medidor.setAttribute('role', 'img');
  medidor.setAttribute('aria-label', `Nível de estoque de ${a.nome}`);
  const nivelEl = criar('i');
  medidor.append(nivelEl);
  animarNivel(nivelEl, 'height', `${Math.round(nivel * 100)}%`);

  card.append(info, medidor);

  const acoes = criar('div', undefined, 'acoes');
  if (ehAdmin) {
    const editar = criar('button', 'Editar', 'botao claro pequeno');
    editar.type = 'button';
    editar.addEventListener('click', () => iniciarEdicao(a));
    const apagar = criar('button', 'Excluir', 'botao perigo pequeno');
    apagar.type = 'button';
    apagar.addEventListener('click', () => excluir(a, apagar));
    acoes.append(editar, apagar);
  } else {
    const retirar = criar('button', 'Retirar', 'botao pequeno');
    retirar.type = 'button';
    retirar.disabled = esgotado || vencido; // conveniência; o servidor também recusa
    retirar.addEventListener('click', () => escolherParaRetirada(a.id));
    acoes.append(retirar);
  }
  card.append(acoes);
  return card;
}

function desenharPrateleira(lista) {
  const maior = Math.max(...lista.map((a) => a.estoque));
  const prateleira = criar('div', undefined, 'prateleira');
  lista.forEach((a) => prateleira.append(etiquetaAlimento(a, maior)));
  return prateleira;
}

async function carregarAlimentos() {
  alimentosCache = await carregarLista(
    $('alimentos'),
    () => api('GET', '/alimentos'),
    desenharPrateleira,
    {
      titulo: 'A despensa está vazia',
      detalhe: ehAdmin ? 'Cadastre o primeiro alimento no formulário ao lado.' : 'Ainda não há alimentos cadastrados. Volte mais tarde.',
    }
  );
  // opções do formulário de retirada: só o que tem estoque e não venceu
  const select = $('ret-alimento');
  select.replaceChildren();
  alimentosCache
    .filter((a) => a.estoque > 0 && a.validade >= hojeISO())
    .forEach((a) => {
      const op = criar('option', a.nome);
      op.value = a.id;
      select.append(op);
    });
  atualizarDisponivel();
  return alimentosCache;
}

function atualizarDisponivel() {
  const a = alimentosCache.find((x) => String(x.id) === $('ret-alimento').value);
  $('ret-disponivel').textContent = a ? `Disponível: ${a.estoque} ${a.unidade}` : 'Nenhum alimento disponível agora.';
}
$('ret-alimento').addEventListener('change', atualizarDisponivel);

function escolherParaRetirada(id) {
  $('ret-alimento').value = String(id);
  atualizarDisponivel();
  $('ret-quantidade').focus();
  $('form-retirada').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- Retiradas e relatório ----------
async function carregarDistribuicoes() {
  return carregarLista(
    $('distribuicoes'),
    () => api('GET', '/distribuicoes'),
    (lista) =>
      tabela(
        ehAdmin ? ['Nº', 'Alimento', 'Quantidade', 'Beneficiário', 'Data'] : ['Nº', 'Alimento', 'Quantidade', 'Data'],
        lista.map((d) => {
          const tr = criar('tr');
          tr.append(criar('td', String(d.id)), criar('td', d.alimento), criar('td', `${d.quantidade} ${d.unidade}`));
          if (ehAdmin) tr.append(criar('td', d.beneficiario));
          tr.append(criar('td', formatarDataHora(d.criada_em)));
          return tr;
        })
      ),
    {
      titulo: ehAdmin ? 'Nenhuma retirada ainda' : 'Você ainda não fez retiradas',
      detalhe: ehAdmin ? 'As retiradas dos beneficiários aparecem aqui.' : 'Escolha um alimento na despensa e clique em Retirar.',
    }
  );
}

async function carregarRelatorio() {
  if (!ehAdmin) return;
  await carregarLista(
    $('relatorio'),
    () => api('GET', '/distribuicoes/relatorio/total'),
    (lista) => {
      const maior = Math.max(...lista.map((r) => r.total));
      const barras = criar('div', undefined, 'barras');
      lista.forEach((r) => {
        const barra = criar('div', undefined, 'barra');
        const rotulo = criar('div', undefined, 'rotulo');
        rotulo.append(criar('span', r.alimento), criar('span', `${r.total} ${r.unidade} em ${r.distribuicoes} retirada${r.distribuicoes === 1 ? '' : 's'}`));
        const trilho = criar('div', undefined, 'trilho');
        const preenchido = criar('i');
        trilho.append(preenchido);
        barra.append(rotulo, trilho);
        barras.append(barra);
        animarNivel(preenchido, 'width', `${Math.round((r.total / maior) * 100)}%`);
      });
      return barras;
    },
    { titulo: 'Nada distribuído ainda', detalhe: 'O total por alimento aparece depois da primeira retirada.' }
  );
}

async function recarregarTudo() {
  const [alimentos, distribuicoes] = await Promise.all([carregarAlimentos(), carregarDistribuicoes(), carregarRelatorio(), carregarBeneficiarios()]);
  desenharResumo(alimentos, distribuicoes);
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
  editandoEstoque = a.estoque;
  $('al-nome').value = a.nome;
  $('al-unidade').value = a.unidade;
  $('al-estoque').value = a.estoque;
  $('al-validade').value = a.validade;
  $('titulo-form-alimento').textContent = `Editar ${a.nome}`;
  $('al-cancelar').hidden = false;
  $('al-nome').focus();
  $('form-alimento').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function sairDaEdicao() {
  editandoId = null;
  editandoEstoque = null;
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
  const edicao = editandoId !== null;
  try {
    if (edicao) await api('PUT', `/alimentos/${editandoId}`, { ...corpo, estoqueEsperado: editandoEstoque });
    else await api('POST', '/alimentos', corpo);
    mostrarMensagem(edicao ? 'Alimento atualizado.' : 'Alimento cadastrado.', 'ok');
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
    if (editandoId === a.id) sairDaEdicao(); // não deixa o formulário editando um item que não existe mais
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
  await recarregarTudo();
}


// ---------- Administrador: redefinir a senha de quem esqueceu ----------
const dialogoTemp = $('dlg-temp');

async function carregarBeneficiarios() {
  if (!ehAdmin) return;
  await carregarLista(
    $('beneficiarios'),
    () => api('GET', '/usuarios'),
    (lista) =>
      tabela(
        ['Nome', 'E-mail', 'Senha'],
        lista.map((u) => {
          const tr = criar('tr');
          const celula = criar('td');
          const botao = criar('button', 'Redefinir senha', 'botao claro pequeno');
          botao.type = 'button';
          botao.addEventListener('click', () => redefinirSenha(u, botao));
          celula.append(botao);
          tr.append(criar('td', u.nome), criar('td', u.email), celula);
          return tr;
        })
      ),
    { titulo: 'Nenhum beneficiário ainda', detalhe: 'As contas criadas na tela de cadastro aparecem aqui.' }
  );
}

async function redefinirSenha(usuarioAlvo, botao) {
  if (!window.confirm(`Redefinir a senha de ${usuarioAlvo.nome}? A senha atual deixará de valer.`)) return;
  botao.disabled = true; // evita clique duplo (geraria duas senhas, e só a última valeria)
  try {
    const r = await api('POST', `/usuarios/${usuarioAlvo.id}/redefinir-senha`);
    $('temp-quem').textContent = usuarioAlvo.nome;
    $('temp-senha').textContent = r.senhaTemporaria;
    $('temp-copiar').textContent = 'Copiar';
    dialogoTemp.showModal();
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
  botao.disabled = false;
}

$('temp-fechar').addEventListener('click', () => {
  $('temp-senha').textContent = ''; // a senha não fica na página depois de fechar
  dialogoTemp.close();
});
$('temp-copiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('temp-senha').textContent);
    $('temp-copiar').textContent = 'Copiada';
  } catch {
    $('temp-copiar').textContent = 'Selecione e copie'; // sem permissão de área de transferência
  }
});

// ---------- Alterar a própria senha ----------
const dialogoSenha = $('dlg-senha');
const erroSenha = $('sn-erro');

$('abrir-senha').addEventListener('click', () => {
  $('form-senha').reset();
  erroSenha.hidden = true;
  dialogoSenha.showModal();
  $('sn-atual').focus();
});
$('sn-cancelar').addEventListener('click', () => dialogoSenha.close());

/** Mostra o erro dentro da janela (o toast fica atrás de uma janela modal). */
function erroNaJanelaSenha(texto) {
  erroSenha.textContent = texto;
  erroSenha.hidden = false;
}

ligarFormulario($('form-senha'), async () => {
  erroSenha.hidden = true;
  // a conferência da repetição é só conveniência de digitação; o servidor valida o resto
  if ($('sn-nova').value !== $('sn-repete').value) {
    erroNaJanelaSenha('As duas senhas novas não são iguais.');
    return;
  }
  try {
    const r = await api('PUT', '/auth/senha', { senhaAtual: $('sn-atual').value, novaSenha: $('sn-nova').value });
    Sessao.salvar(r.token, Sessao.usuario()); // o token antigo deixou de valer com a troca
    dialogoSenha.close();
    mostrarMensagem('Senha alterada.', 'ok');
  } catch (e) {
    erroNaJanelaSenha(e.message);
  }
});

recarregarTudo();
