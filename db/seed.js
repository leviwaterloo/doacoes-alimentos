/**
 * Script de seed: apaga os dados e insere dados de demonstração.
 * Camada: DADOS. Uso: npm run seed
 */
const bcrypt = require('bcryptjs');
const { db, transacao } = require('../src/data/db');

// Hash bcrypt: a senha nunca vai em texto puro para o banco.
// Custo 10 é um bom equilíbrio entre segurança e velocidade.
const hash = (senha) => bcrypt.hashSync(senha, 10);

transacao(() => {
  // Ordem importa: filhas (distribuicoes) antes das tabelas referenciadas
  db.exec('DELETE FROM distribuicoes; DELETE FROM alimentos; DELETE FROM usuarios;');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('distribuicoes','alimentos','usuarios');");

  // Consultas parametrizadas (?) mesmo no seed, para manter o padrão
  const novoUsuario = db.prepare(
    'INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)'
  );
  novoUsuario.run('Administrador', 'admin@doacoes.com', hash('admin123'), 'administrador');
  novoUsuario.run('Maria Beneficiária', 'maria@doacoes.com', hash('maria123'), 'beneficiario');
  novoUsuario.run('João Beneficiário', 'joao@doacoes.com', hash('joao123'), 'beneficiario');

  const novoAlimento = db.prepare(
    'INSERT INTO alimentos (nome, unidade, estoque, validade) VALUES (?, ?, ?, ?)'
  );
  novoAlimento.run('Arroz', 'kg', 50, '2027-06-30');
  novoAlimento.run('Feijão', 'kg', 30, '2027-03-15');
  novoAlimento.run('Óleo de soja', 'litro', 20, '2027-01-31');
  novoAlimento.run('Macarrão', 'pacote', 40, '2027-09-10');

  const novaDistribuicao = db.prepare(
    'INSERT INTO distribuicoes (beneficiario_id, alimento_id, quantidade) VALUES (?, ?, ?)'
  );
  novaDistribuicao.run(2, 1, 5);
  novaDistribuicao.run(2, 2, 3);
  novaDistribuicao.run(3, 1, 4);
});

console.log('Seed concluído: 3 usuários, 4 alimentos, 3 distribuições.');
