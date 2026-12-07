/**
 * Serviço de usuários (gestão feita pelo administrador). Camada: SERVIÇOS.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const usuarioData = require('../data/usuarioData');
const ErroDeRegra = require('../errors/ErroDeRegra');
const v = require('./validacao');

// Sem letras e números parecidos (0/O, 1/l/I): a senha será lida e digitada por uma pessoa
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/**
 * Gera uma senha temporária aleatória.
 * Por que crypto.randomInt e não Math.random: Math.random é previsível e não serve
 * para segredos; o módulo crypto usa uma fonte de aleatoriedade segura.
 * @param {number} tamanho número de caracteres
 * @returns {string}
 */
function gerarSenhaTemporaria(tamanho = 10) {
  return Array.from({ length: tamanho }, () => ALFABETO[crypto.randomInt(ALFABETO.length)]).join('');
}

/** @returns {object[]} beneficiários cadastrados (id, nome, email), sem nenhum dado de senha */
function listarBeneficiarios() {
  return usuarioData.listarBeneficiarios();
}

/**
 * Redefine a senha de um beneficiário que a esqueceu.
 *
 * Regra de negócio: só se redefine senha de BENEFICIÁRIO. Contas de administrador
 * não podem ser redefinidas por esta rota, para um administrador não tomar a conta
 * de outro.
 * Segurança: a senha temporária só existe em texto na resposta desta chamada; no
 * banco vai o hash bcrypt. Ela nunca é registrada em log.
 *
 * @param {number|string} id id do beneficiário (vindo da URL)
 * @returns {{senhaTemporaria:string}}
 * @throws {ErroDeRegra} 400 id inválido; 404 não existe; 403 se não for beneficiário
 */
function redefinirSenha(id) {
  const usuario = usuarioData.buscarPorId(v.inteiro(id, 'id'));
  if (!usuario) throw new ErroDeRegra(404, 'Usuário não encontrado.');
  if (usuario.papel !== 'beneficiario') {
    throw new ErroDeRegra(403, 'Só é possível redefinir a senha de beneficiários.');
  }
  const senhaTemporaria = gerarSenhaTemporaria();
  usuarioData.atualizarSenha(usuario.id, bcrypt.hashSync(senhaTemporaria, 10));
  return { senhaTemporaria };
}

module.exports = { listarBeneficiarios, redefinirSenha };
