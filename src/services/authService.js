/**
 * Serviço de autenticação (cadastro e login). Camada: SERVIÇOS.
 */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const usuarioData = require('../data/usuarioData');
const ErroDeRegra = require('../errors/ErroDeRegra');
const v = require('./validacao');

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
  const senha = v.texto(entrada.senha, 'Senha', 6, 72); // 72: limite do bcrypt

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
  if (!usuario || !bcrypt.compareSync(senha, usuario.senha_hash)) {
    throw new ErroDeRegra(401, 'E-mail ou senha incorretos.');
  }
  // O token carrega id e papel; o segredo vem do .env, nunca do código
  const token = jwt.sign({ id: usuario.id, papel: usuario.papel }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });
  return { token, usuario: { id: usuario.id, nome: usuario.nome, papel: usuario.papel } };
}

module.exports = { cadastrar, login };
