/**
 * Validadores de entrada. Camada: SERVIÇOS.
 *
 * Por que: nunca confiamos no que chega do usuário. Toda entrada é checada
 * (tipo, formato, faixa) no servidor, mesmo que a tela já valide.
 * Cada função devolve o valor limpo ou lança ErroDeRegra 400.
 */
const ErroDeRegra = require('../errors/ErroDeRegra');

/**
 * @param {*} valor
 * @param {string} campo nome do campo (para a mensagem)
 * @param {number} min
 * @param {number} max
 * @returns {string} texto sem espaços nas pontas
 * @throws {ErroDeRegra} 400 se não for texto ou estiver fora da faixa de tamanho
 */
function texto(valor, campo, min = 1, max = 100) {
  if (typeof valor !== 'string') throw new ErroDeRegra(400, `${campo} deve ser texto.`);
  const limpo = valor.trim();
  if (limpo.length < min || limpo.length > max) {
    throw new ErroDeRegra(400, `${campo} deve ter entre ${min} e ${max} caracteres.`);
  }
  return limpo;
}

/**
 * @param {*} valor
 * @param {string} campo
 * @param {number} min
 * @param {number} max
 * @returns {number} inteiro válido
 * @throws {ErroDeRegra} 400 se não for inteiro ou estiver fora da faixa
 */
function inteiro(valor, campo, min = 1, max = 1000000) {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ErroDeRegra(400, `${campo} deve ser um número inteiro entre ${min} e ${max}.`);
  }
  return n;
}

/**
 * @param {*} valor
 * @param {string} campo
 * @returns {string} data AAAA-MM-DD válida
 * @throws {ErroDeRegra} 400 se o formato ou a data forem inválidos
 */
function data(valor, campo) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new ErroDeRegra(400, `${campo} deve estar no formato AAAA-MM-DD.`);
  }
  const d = new Date(`${valor}T00:00:00Z`);
  // ao reconverter, uma data impossível (2027-02-31) muda e é rejeitada
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== valor) {
    throw new ErroDeRegra(400, `${campo} não é uma data válida.`);
  }
  return valor;
}

/**
 * @param {*} valor
 * @returns {string} e-mail em minúsculas
 * @throws {ErroDeRegra} 400 se o formato for inválido
 */
function email(valor) {
  const e = texto(valor, 'E-mail', 5, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new ErroDeRegra(400, 'E-mail inválido.');
  return e;
}

/**
 * Valida uma senha NOVA (cadastro ou troca).
 * Por que bytes: o bcrypt só considera os primeiros 72 BYTES. Letras acentuadas
 * ocupam mais de um byte, então uma senha de 72 caracteres pode ser cortada em
 * silêncio e deixar de ser tão forte quanto parece.
 * @param {*} valor
 * @param {string} campo
 * @param {number} min tamanho mínimo em caracteres
 * @returns {string} a senha
 * @throws {ErroDeRegra} 400 se for curta demais ou passar de 72 bytes
 */
function senha(valor, campo, min = 6) {
  const s = texto(valor, campo, min, 72);
  if (Buffer.byteLength(s, 'utf8') > 72) {
    throw new ErroDeRegra(400, `${campo} é longa demais (máximo de 72 bytes; letras acentuadas ocupam mais de um).`);
  }
  return s;
}

module.exports = { texto, inteiro, data, email, senha };
