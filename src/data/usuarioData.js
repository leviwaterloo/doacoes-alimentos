/**
 * Acesso a dados de usuários. Camada: DADOS (único lugar com SQL de usuarios).
 * Todas as consultas são parametrizadas (?) para impedir SQL injection.
 */
const { db } = require('./db');

/**
 * Busca um usuário pelo e-mail (usado no login).
 * @param {string} email
 * @returns {object|undefined} usuário com senha_hash, ou undefined
 */
function buscarPorEmail(email) {
  return db.prepare('SELECT * FROM usuarios WHERE email = ?').get(email);
}

/**
 * Cria um usuário. O e-mail repetido é barrado pelo UNIQUE do banco.
 * @param {{nome:string,email:string,senhaHash:string,papel:string}} dados
 * @returns {number} id criado
 * @throws {Error} se o e-mail já existir (UNIQUE)
 */
function criar({ nome, email, senhaHash, papel }) {
  const r = db
    .prepare('INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)')
    .run(nome, email, senhaHash, papel);
  return Number(r.lastInsertRowid);
}

module.exports = { buscarPorEmail, criar };
