/**
 * Tratamento centralizado de erros. Camada: ROTAS (HTTP).
 * Todo erro lançado nas rotas e serviços chega aqui e vira uma resposta JSON.
 */
const ErroDeRegra = require('../errors/ErroDeRegra');

/** Resposta 404 para rotas da API que não existem. */
function naoEncontrado(req, res, next) {
  next(new ErroDeRegra(404, 'Rota não encontrada.'));
}

/**
 * Traduz o erro em resposta. Erros de regra mostram a mensagem; qualquer outro
 * vira 500 genérico.
 * Segurança: não devolvemos detalhes internos (stack, SQL) ao cliente, pois
 * ajudariam quem ataca; o detalhe vai só para o log do servidor.
 */
// eslint-disable-next-line no-unused-vars
function tratarErros(erro, req, res, next) {
  if (erro instanceof ErroDeRegra) {
    return res.status(erro.status).json({ erro: erro.message });
  }
  // JSON malformado enviado pelo cliente
  if (erro.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'Corpo da requisição inválido (JSON malformado).' });
  }
  // Erros causados pelo cliente e detectados pelo Express: não são falha do servidor
  if (erro.type === 'entity.too.large') {
    return res.status(413).json({ erro: 'Corpo da requisição grande demais.' });
  }
  if (erro instanceof URIError || (erro.status === 400 && erro.expose)) {
    return res.status(400).json({ erro: 'Requisição inválida.' });
  }
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
}

module.exports = { naoEncontrado, tratarErros };
