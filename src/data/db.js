/**
 * Conexão com o banco SQLite. Camada: DADOS.
 * Abre o arquivo indicado em DB_PATH (.env) e aplica o esquema se necessário.
 *
 * Usa o módulo `node:sqlite`, que já vem dentro do Node.js (22.5 ou mais novo):
 * não precisa compilar nada, o que evita erros de instalação no Windows.
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
require('dotenv').config();

// Caminho vem do .env para não ficar fixo no código (e o arquivo fica fora do Git)
const caminho = process.env.DB_PATH || './doacoes.db';
const db = new DatabaseSync(caminho);

// Cria as tabelas se ainda não existirem (o schema.sql liga as chaves estrangeiras)
db.exec(fs.readFileSync(path.join(__dirname, '../../db/schema.sql'), 'utf8'));

/**
 * Executa várias operações como uma transação: ou todas valem, ou nenhuma.
 * Por que: garante que a verificação e a gravação não fiquem pela metade.
 *
 * @param {Function} funcao operações a executar; o retorno dela é devolvido
 * @returns {*} o que a função devolver
 * @throws {Error} repassa qualquer erro e desfaz (ROLLBACK) o que foi feito
 */
function transacao(funcao) {
  db.exec('BEGIN');
  try {
    const resultado = funcao();
    db.exec('COMMIT');
    return resultado;
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}

module.exports = { db, transacao };
