/**
 * Utilitários compartilhados do front end. Camada: FRONT END.
 * Sessão (token), chamada à API com fetch, mensagens e os 4 estados de tela.
 */

// ---------- Sessão ----------
// O token fica no sessionStorage (some ao fechar a aba). Envolvido em try/catch
// porque o navegador pode bloquear o armazenamento.
const Sessao = {
  salvar(token, usuario) {
    try {
      sessionStorage.setItem('token', token);
      sessionStorage.setItem('usuario', JSON.stringify(usuario));
    } catch { /* sem armazenamento: o usuário terá que entrar de novo */ }
  },
  token() {
    try { return sessionStorage.getItem('token'); } catch { return null; }
  },
  usuario() {
    try { return JSON.parse(sessionStorage.getItem('usuario')); } catch { return null; }
  },
  limpar() {
    try { sessionStorage.clear(); } catch { /* ignora */ }
  },
};

// ---------- Chamada à API ----------
/**
 * Chama a API enviando o token. Em erro, lança Error com a mensagem do servidor,
 * para a tela mostrar exatamente o que a API devolveu (400, 403, 409...).
 * @param {string} metodo GET, POST, PUT, DELETE
 * @param {string} rota   ex.: "/alimentos"
 * @param {object} [corpo] objeto enviado como JSON
 * @returns {Promise<*>} JSON da resposta (ou null no 204)
 */
async function api(metodo, rota, corpo) {
  const cabecalhos = { 'Content-Type': 'application/json' };
  const token = Sessao.token();
  if (token) cabecalhos.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(`/api${rota}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor.');
  }
  const texto = await resposta.text();
  const dados = texto ? JSON.parse(texto) : null;

  if (!resposta.ok) {
    // 401 com token = sessão expirada: volta para o login
    if (resposta.status === 401 && token) {
      Sessao.limpar();
      window.location.href = '/';
    }
    throw new Error((dados && dados.erro) || 'Erro inesperado.');
  }
  return dados;
}

// ---------- Mensagens ----------
/**
 * Mostra uma mensagem de sucesso ou erro no elemento #mensagem.
 * textContent (e nunca innerHTML): o texto pode vir da API ou do usuário, e
 * innerHTML executaria HTML/JS malicioso (XSS).
 * @param {string} texto
 * @param {'ok'|'erro'} tipo
 */
function mostrarMensagem(texto, tipo) {
  const el = document.getElementById('mensagem');
  el.textContent = texto;
  el.className = `mensagem ${tipo}`;
  el.hidden = false;
}
function limparMensagem() {
  document.getElementById('mensagem').hidden = true;
}

// ---------- Criação segura de elementos ----------
/**
 * Cria um elemento com texto. O texto entra por textContent, nunca por innerHTML.
 * @param {string} tag
 * @param {string} [texto]
 * @param {string} [classe]
 * @returns {HTMLElement}
 */
function criar(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto !== undefined) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

// ---------- Os 4 estados de tela ----------
/**
 * Carrega dados para um container mostrando os quatro estados:
 * carregando, erro, vazio e sucesso.
 * @param {HTMLElement} container onde desenhar
 * @param {Function} buscar função assíncrona que devolve uma lista
 * @param {Function} desenhar recebe a lista e devolve o elemento (tabela)
 * @param {string} textoVazio mensagem quando a lista vem vazia
 */
async function carregarLista(container, buscar, desenhar, textoVazio) {
  container.replaceChildren(criar('p', 'Carregando...', 'estado')); // estado 1: carregando
  try {
    const lista = await buscar();
    if (lista.length === 0) {
      container.replaceChildren(criar('p', textoVazio, 'estado')); // estado 2: vazio
      return lista;
    }
    container.replaceChildren(desenhar(lista)); // estado 3: sucesso
    return lista;
  } catch (e) {
    container.replaceChildren(criar('p', e.message, 'estado erro')); // estado 4: erro
    return [];
  }
}

// ---------- Proteção contra clique duplo ----------
/**
 * Liga um formulário a uma ação assíncrona, desabilitando o botão durante o
 * envio. Sem isso, um clique duplo enviaria o pedido duas vezes (e, por
 * exemplo, retiraria o alimento duas vezes).
 * @param {HTMLFormElement} form
 * @param {Function} acao função assíncrona chamada no envio
 */
function ligarFormulario(form, acao) {
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const botao = form.querySelector('button[type="submit"]');
    if (botao.disabled) return;
    botao.disabled = true;
    try {
      await acao();
    } finally {
      botao.disabled = false;
    }
  });
}

/** Formata AAAA-MM-DD como DD/MM/AAAA. */
function formatarData(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
