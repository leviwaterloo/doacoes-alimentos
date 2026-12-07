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
 * Busca um usuário pelo id (usado na troca de senha, com o id vindo do token).
 * @param {number} id
 * @returns {object|undefined} usuário com senha_hash, ou undefined
 */
function buscarPorId(id) {
  return db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
}

/**
 * Lista os beneficiários. Não traz o hash da senha: ele não deve sair da camada de dados.
 * @returns {{id:number,nome:string,email:string}[]}
 */
function listarBeneficiarios() {
  return db.prepare("SELECT id, nome, email FROM usuarios WHERE papel = 'beneficiario' ORDER BY nome").all();
}

/**
 * Grava um novo hash de senha para o usuário.
 * @param {number} id
 * @param {string} senhaHash hash bcrypt da nova senha (nunca a senha em texto)
 * @returns {number} linhas alteradas (0 = usuário não existe)
 */
function atualizarSenha(id, senhaHash) {
  return Number(db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(senhaHash, id).changes);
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

module.exports = { buscarPorEmail, buscarPorId, listarBeneficiarios, criar, atualizarSenha };
