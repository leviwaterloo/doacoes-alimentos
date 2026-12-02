/**
 * Serviço de alimentos (CRUD). Camada: SERVIÇOS.
 * Valida a entrada e traduz erros do banco em erros de regra.
 */
const alimentoData = require('../data/alimentoData');
const ErroDeRegra = require('../errors/ErroDeRegra');
const v = require('./validacao');

/**
 * Valida e normaliza os campos de um alimento.
 * @param {object} e entrada crua do corpo da requisição
 * @returns {{nome:string,unidade:string,estoque:number,validade:string}}
 * @throws {ErroDeRegra} 400 se algum campo for inválido
 */
function validar(e) {
  return {
    nome: v.texto(e.nome, 'Nome', 2, 60),
    unidade: v.texto(e.unidade, 'Unidade', 1, 20),
    estoque: v.inteiro(e.estoque, 'Estoque', 0, 1000000),
    validade: v.data(e.validade, 'Validade'),
  };
}

/** @returns {object[]} todos os alimentos */
function listar() {
  return alimentoData.listar();
}

/**
 * @param {number|string} id
 * @returns {object} o alimento
 * @throws {ErroDeRegra} 400 id inválido; 404 não encontrado
 */
function obter(id) {
  const alimento = alimentoData.buscarPorId(v.inteiro(id, 'id'));
  if (!alimento) throw new ErroDeRegra(404, 'Alimento não encontrado.');
  return alimento;
}

/**
 * @param {object} entrada
 * @returns {object} alimento criado
 * @throws {ErroDeRegra} 400 entrada inválida; 409 nome repetido
 */
function criar(entrada) {
  const dados = validar(entrada);
  try {
    return alimentoData.buscarPorId(alimentoData.criar(dados));
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new ErroDeRegra(409, 'Já existe um alimento com esse nome.');
    throw e;
  }
}

/**
 * @param {number|string} id
 * @param {object} entrada
 * @returns {object} alimento atualizado
 * @throws {ErroDeRegra} 400 inválido; 404 não existe; 409 nome repetido
 */
function atualizar(id, entrada) {
  const idNum = v.inteiro(id, 'id');
  const dados = validar(entrada);
  try {
    if (alimentoData.atualizar(idNum, dados) === 0) throw new ErroDeRegra(404, 'Alimento não encontrado.');
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new ErroDeRegra(409, 'Já existe um alimento com esse nome.');
    throw e;
  }
  return alimentoData.buscarPorId(idNum);
}

/**
 * @param {number|string} id
 * @throws {ErroDeRegra} 400 inválido; 404 não existe; 409 se já foi distribuído
 */
function remover(id) {
  const idNum = v.inteiro(id, 'id');
  try {
    if (alimentoData.remover(idNum) === 0) throw new ErroDeRegra(404, 'Alimento não encontrado.');
  } catch (e) {
    // FOREIGN KEY: o banco impede apagar alimento que já tem distribuições
    if (String(e.message).includes('FOREIGN KEY')) {
      throw new ErroDeRegra(409, 'Alimento já distribuído não pode ser removido.');
    }
    throw e;
  }
}

module.exports = { listar, obter, criar, atualizar, remover };
