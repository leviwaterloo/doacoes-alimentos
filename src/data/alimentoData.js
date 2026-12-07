/**
 * Acesso a dados de alimentos. Camada: DADOS (único lugar com SQL de alimentos).
 * Consultas parametrizadas: o valor nunca é concatenado no texto do SQL.
 */
const { db } = require('./db');

/** @returns {object[]} todos os alimentos, em ordem alfabética */
function listar() {
  return db.prepare('SELECT * FROM alimentos ORDER BY nome').all();
}

/**
 * @param {number} id
 * @returns {object|undefined} o alimento ou undefined
 */
function buscarPorId(id) {
  return db.prepare('SELECT * FROM alimentos WHERE id = ?').get(id);
}

/**
 * @param {{nome:string,unidade:string,estoque:number,validade:string}} a
 * @returns {number} id criado
 * @throws {Error} nome repetido (UNIQUE) ou estoque negativo (CHECK)
 */
function criar({ nome, unidade, estoque, validade }) {
  const r = db
    .prepare('INSERT INTO alimentos (nome, unidade, estoque, validade) VALUES (?, ?, ?, ?)')
    .run(nome, unidade, estoque, validade);
  return Number(r.lastInsertRowid);
}

/**
 * Atualiza um alimento SOMENTE se o estoque ainda for o que a pessoa viu ao abrir
 * a edição.
 *
 * Por que: sem o "AND estoque = ?", quem abre a edição com 10 kg, enquanto outra
 * pessoa retira 8, salvaria 10 por cima e "desfaria" a retirada (o estoque de 10
 * serviria para tirar 16). Aqui a conferência e a gravação são uma instrução só.
 *
 * @param {number} id
 * @param {{nome:string,unidade:string,estoque:number,validade:string}} a
 * @param {number} estoqueEsperado estoque que a pessoa viu ao abrir a edição
 * @returns {number} linhas alteradas (0 = id não existe OU o estoque mudou)
 */
function atualizar(id, { nome, unidade, estoque, validade }, estoqueEsperado) {
  return Number(
    db
      .prepare('UPDATE alimentos SET nome = ?, unidade = ?, estoque = ?, validade = ? WHERE id = ? AND estoque = ?')
      .run(nome, unidade, estoque, validade, id, estoqueEsperado).changes
  );
}

/**
 * @param {number} id
 * @returns {number} linhas apagadas (0 = id não existe)
 * @throws {Error} se já houver distribuições (FOREIGN KEY)
 */
function remover(id) {
  return Number(db.prepare('DELETE FROM alimentos WHERE id = ?').run(id).changes);
}

/**
 * Tira do estoque SOMENTE se houver quantidade suficiente.
 *
 * Por que assim: o "WHERE estoque >= ?" e a subtração acontecem em UMA
 * instrução atômica. Verificar antes (SELECT) e gravar depois (UPDATE) deixaria
 * passar duas requisições simultâneas. Além disso, o CHECK(estoque >= 0) do
 * esquema é a última barreira.
 *
 * @param {number} id
 * @param {number} quantidade
 * @returns {boolean} true se baixou o estoque; false se não havia o bastante
 */
function baixarEstoque(id, quantidade) {
  const r = db
    .prepare('UPDATE alimentos SET estoque = estoque - ? WHERE id = ? AND estoque >= ?')
    .run(quantidade, id, quantidade);
  return Number(r.changes) === 1;
}

module.exports = { listar, buscarPorId, criar, atualizar, remover, baixarEstoque };
