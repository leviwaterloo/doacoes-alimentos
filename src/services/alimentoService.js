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

/**
 * Confere se já existe alimento com o mesmo nome, ignorando maiúsculas e acentos de caixa.
 * Por que no serviço: o UNIQUE do banco distingue "Arroz" de "arroz".
 * @param {string} nome
 * @param {number} [idIgnorado] id do próprio alimento, ao editar
 * @throws {ErroDeRegra} 409 se já existir
 */
function garantirNomeLivre(nome, idIgnorado) {
  const igual = (a, b) => a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');
  if (alimentoData.listar().some((a) => a.id !== idIgnorado && igual(a.nome, nome))) {
    throw new ErroDeRegra(409, 'Já existe um alimento com esse nome.');
  }
}

/** @returns {object[]} todos os alimentos, em ordem alfabética (com acentos tratados) */
function listar() {
  // localeCompare em pt-BR: o ORDER BY do SQLite ordena por código e põe "Óleo" no fim
  return alimentoData.listar().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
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
  garantirNomeLivre(dados.nome);
  try {
    return alimentoData.buscarPorId(alimentoData.criar(dados));
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new ErroDeRegra(409, 'Já existe um alimento com esse nome.');
    throw e;
  }
}

/**
 * Regra de negócio: o estoque só é gravado se não mudou desde que a pessoa abriu a
 * edição (estoqueEsperado); senão uma retirada feita nesse meio-tempo seria desfeita.
 *
 * @param {number|string} id
 * @param {object} entrada campos do alimento mais "estoqueEsperado"
 * @returns {object} alimento atualizado
 * @throws {ErroDeRegra} 400 inválido; 404 não existe; 409 nome repetido ou estoque alterado
 */
function atualizar(id, entrada) {
  const idNum = v.inteiro(id, 'id');
  const dados = validar(entrada);
  const estoqueEsperado = v.inteiro(entrada.estoqueEsperado, 'estoqueEsperado', 0, 1000000);
  garantirNomeLivre(dados.nome, idNum);
  try {
    if (alimentoData.atualizar(idNum, dados, estoqueEsperado) === 0) {
      if (!alimentoData.buscarPorId(idNum)) throw new ErroDeRegra(404, 'Alimento não encontrado.');
      throw new ErroDeRegra(409, 'O estoque deste alimento mudou enquanto você editava. Atualize a página e confira o valor.');
    }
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
