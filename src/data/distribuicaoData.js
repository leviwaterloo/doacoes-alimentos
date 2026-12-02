/**
 * Acesso a dados de distribuições. Camada: DADOS (único lugar com SQL delas).
 * Contém o JOIN (distribuição + alimento + beneficiário) e a agregação (SUM/GROUP BY).
 */
const { db } = require('./db');

/**
 * Registra uma distribuição. Deve ser chamada dentro da mesma transação que
 * baixa o estoque (ver distribuicaoService).
 * @param {{beneficiarioId:number,alimentoId:number,quantidade:number}} d
 * @returns {number} id criado
 */
function criar({ beneficiarioId, alimentoId, quantidade }) {
  const r = db
    .prepare('INSERT INTO distribuicoes (beneficiario_id, alimento_id, quantidade) VALUES (?, ?, ?)')
    .run(beneficiarioId, alimentoId, quantidade);
  return Number(r.lastInsertRowid);
}

// JOIN: traz o nome do alimento e do beneficiário junto com cada distribuição
const SELECT_COM_JOIN = `
  SELECT d.id, d.quantidade, d.criada_em, d.beneficiario_id,
         a.nome AS alimento, a.unidade,
         u.nome AS beneficiario
    FROM distribuicoes d
    JOIN alimentos a ON a.id = d.alimento_id
    JOIN usuarios  u ON u.id = d.beneficiario_id`;

/**
 * @param {number} id
 * @returns {object|undefined} distribuição com nomes (JOIN), ou undefined
 */
function buscarPorId(id) {
  return db.prepare(`${SELECT_COM_JOIN} WHERE d.id = ?`).get(id);
}

/**
 * @param {number} beneficiarioId
 * @returns {object[]} só as distribuições desse beneficiário
 */
function listarPorBeneficiario(beneficiarioId) {
  return db
    .prepare(`${SELECT_COM_JOIN} WHERE d.beneficiario_id = ? ORDER BY d.id DESC`)
    .all(beneficiarioId);
}

/** @returns {object[]} todas as distribuições (uso do administrador) */
function listarTodas() {
  return db.prepare(`${SELECT_COM_JOIN} ORDER BY d.id DESC`).all();
}

/**
 * Agregação: total distribuído por alimento.
 * @returns {{alimento:string,unidade:string,total:number,distribuicoes:number}[]}
 */
function totalPorAlimento() {
  return db
    .prepare(
      `SELECT a.nome AS alimento, a.unidade,
              SUM(d.quantidade) AS total, COUNT(*) AS distribuicoes
         FROM distribuicoes d
         JOIN alimentos a ON a.id = d.alimento_id
        GROUP BY a.id
        ORDER BY total DESC`
    )
    .all();
}

module.exports = { criar, buscarPorId, listarPorBeneficiario, listarTodas, totalPorAlimento };
