/**
 * Serviço de autenticação (cadastro e login). Camada: SERVIÇOS.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const usuarioData = require('../data/usuarioData');
const ErroDeRegra = require('../errors/ErroDeRegra');
const v = require('./validacao');

// Hash de uma senha que ninguém usa. Quando o e-mail não existe, comparamos com ele
// para o login levar o mesmo tempo nos dois casos; sem isso, a diferença de tempo
// revelaria quais e-mails estão cadastrados.
const HASH_FICTICIO = bcrypt.hashSync('senha-que-ninguem-usa', 10);

/**
 * Identifica a "versão" da senha de um usuário, sem expor o hash.
 * Vai dentro do token: quando a senha muda, o hash muda e os tokens antigos deixam
 * de valer, sem precisar de coluna nova no banco.
 * @param {string} senhaHash hash bcrypt gravado no banco
 * @returns {string}
 */
function versaoDaSenha(senhaHash) {
  return crypto.createHash('sha256').update(senhaHash).digest('hex').slice(0, 16);
}

/**
 * Gera o token JWT de um usuário. O segredo vem do .env, nunca do código.
 * @param {{id:number,papel:string,senha_hash:string}} usuario
 * @returns {string}
 */
function emitirToken(usuario) {
  return jwt.sign(
    { id: usuario.id, papel: usuario.papel, sv: versaoDaSenha(usuario.senha_hash) },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
  );
}

/**
 * Cadastra um novo usuário SEMPRE como beneficiário.
 *
 * Segurança: o papel nunca vem do corpo da requisição. Se viesse, qualquer um
 * se cadastraria como administrador. Administradores só são criados no seed.
 *
 * @param {{nome:string,email:string,senha:string}} entrada
 * @returns {{id:number,nome:string,email:string,papel:string}}
 * @throws {ErroDeRegra} 400 entrada inválida; 409 e-mail já cadastrado
 */
function cadastrar(entrada) {
  const nome = v.texto(entrada.nome, 'Nome', 2, 80);
  const email = v.email(entrada.email);
  const senha = v.senha(entrada.senha, 'Senha', 6);

  if (usuarioData.buscarPorEmail(email)) {
    throw new ErroDeRegra(409, 'Este e-mail já está cadastrado.');
  }
  // bcrypt guarda só o hash: se o banco vazar, as senhas não vazam junto
  const senhaHash = bcrypt.hashSync(senha, 10);
  try {
    const id = usuarioData.criar({ nome, email, senhaHash, papel: 'beneficiario' });
    return { id, nome, email, papel: 'beneficiario' };
  } catch (e) {
    // UNIQUE no banco garante a regra mesmo com duas requisições simultâneas
    if (String(e.message).includes('UNIQUE')) {
      throw new ErroDeRegra(409, 'Este e-mail já está cadastrado.');
    }
    throw e;
  }
}

/**
 * Autentica e devolve um token JWT.
 *
 * Segurança: a mesma mensagem para "e-mail não existe" e "senha errada", para
 * não revelar a quem ataca quais e-mails estão cadastrados.
 *
 * @param {{email:string,senha:string}} entrada
 * @returns {{token:string,usuario:{id:number,nome:string,papel:string}}}
 * @throws {ErroDeRegra} 400 entrada inválida; 401 credenciais incorretas
 */
function login(entrada) {
  const email = v.email(entrada.email);
  const senha = v.texto(entrada.senha, 'Senha', 1, 72);

  const usuario = usuarioData.buscarPorEmail(email);
  // sempre roda o bcrypt (com o hash fictício se o e-mail não existe): mesmo tempo nos dois casos
  const senhaConfere = bcrypt.compareSync(senha, usuario ? usuario.senha_hash : HASH_FICTICIO);
  if (!usuario || !senhaConfere) {
    throw new ErroDeRegra(401, 'E-mail ou senha incorretos.');
  }
  return { token: emitirToken(usuario), usuario: { id: usuario.id, nome: usuario.nome, papel: usuario.papel } };
}

/**
 * Confere se o token ainda vale, olhando o banco a cada requisição.
 *
 * Segurança: só assinatura válida não basta. O token deixa de valer se o usuário
 * foi apagado ou se a senha dele mudou depois de o token ser emitido.
 * O papel também vem do banco, então uma mudança de papel vale na hora.
 *
 * @param {{id:number,sv:string}} payload conteúdo já verificado do JWT
 * @returns {{id:number,papel:string}}
 * @throws {ErroDeRegra} 401 se o usuário não existe mais ou a senha mudou
 */
function validarSessao(payload) {
  const usuario = usuarioData.buscarPorId(payload.id);
  if (!usuario || payload.sv !== versaoDaSenha(usuario.senha_hash)) {
    throw new ErroDeRegra(401, 'Sessão inválida ou expirada. Entre novamente.');
  }
  return { id: usuario.id, papel: usuario.papel };
}

/**
 * Troca a senha do usuário autenticado.
 *
 * Segurança: exige a SENHA ATUAL. Sem isso, quem pegasse um computador
 * desbloqueado (ou um token roubado) trocaria a senha e tomaria a conta.
 * O id vem do token, nunca do corpo: ninguém troca a senha de outra pessoa.
 *
 * @param {number} usuarioId id do usuário vindo do token
 * @param {{senhaAtual:string,novaSenha:string}} entrada
 * @returns {{token:string}} token novo: os anteriores deixam de valer com a troca
 * @throws {ErroDeRegra} 400 entrada inválida, senha atual incorreta ou nova senha
 *         igual à atual; 404 se o usuário não existir mais
 */
function alterarSenha(usuarioId, entrada) {
  const senhaAtual = v.texto(entrada.senhaAtual, 'Senha atual', 1, 72);
  const novaSenha = v.senha(entrada.novaSenha, 'Nova senha', 6);

  const usuario = usuarioData.buscarPorId(usuarioId);
  if (!usuario) throw new ErroDeRegra(404, 'Usuário não encontrado.');
  // 400 (e não 401): o 401 faria a tela achar que a sessão expirou e deslogar
  if (!bcrypt.compareSync(senhaAtual, usuario.senha_hash)) {
    throw new ErroDeRegra(400, 'A senha atual está incorreta.');
  }
  if (senhaAtual === novaSenha) {
    throw new ErroDeRegra(400, 'A nova senha deve ser diferente da atual.');
  }
  usuarioData.atualizarSenha(usuarioId, bcrypt.hashSync(novaSenha, 10));
  // devolve um token novo para a pessoa continuar logada neste aparelho
  return { token: emitirToken(usuarioData.buscarPorId(usuarioId)) };
}

module.exports = { cadastrar, login, alterarSenha, validarSessao };
