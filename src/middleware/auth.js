/**
 * Middleware de autenticação e de papel. Camada: ROTAS (HTTP).
 */
const jwt = require('jsonwebtoken');
const ErroDeRegra = require('../errors/ErroDeRegra');
const authService = require('../services/authService');

/**
 * Exige um token JWT válido no cabeçalho "Authorization: Bearer <token>".
 * Coloca { id, papel } em req.usuario para as próximas etapas usarem.
 * Por que: o id do usuário vem do token assinado, não do que o cliente envia.
 */
function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization || '';
  const [tipo, token] = cabecalho.split(' ');
  if (tipo !== 'Bearer' || !token) {
    return next(new ErroDeRegra(401, 'Faça login para continuar.'));
  }
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(new ErroDeRegra(401, 'Sessão inválida ou expirada. Entre novamente.'));
  }
  try {
    // o serviço confere no banco se o usuário existe e se a senha não mudou desde o token
    req.usuario = authService.validarSessao(payload);
    next();
  } catch (e) {
    next(e);
  }
}

/**
 * Cria um middleware que só deixa passar quem tem um dos papéis informados.
 * Por que: a tela esconde botões, mas quem garante a permissão é o servidor.
 * @param {...string} papeis papéis permitidos
 * @returns {Function} middleware Express (401 sem login, 403 sem permissão)
 */
function exigirPapel(...papeis) {
  return (req, res, next) => {
    if (!req.usuario) return next(new ErroDeRegra(401, 'Faça login para continuar.'));
    if (!papeis.includes(req.usuario.papel)) {
      return next(new ErroDeRegra(403, 'Seu perfil não tem permissão para esta ação.'));
    }
    next();
  };
}

module.exports = { autenticar, exigirPapel };
