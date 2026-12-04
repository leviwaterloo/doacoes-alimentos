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
  // Datas relativas a hoje: assim, quem rodar o seed em qualquer dia vê os avisos
  // de "vence em breve" e "vencido" funcionando, em vez de datas que já passaram.
  const emDias = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

  // [nome, unidade, estoque inicial, validade]
  // Arroz e Feijão já descontam as retiradas de exemplo abaixo (50-9 e 30-3),
  // para o estoque mostrado ser coerente com o histórico.
  const alimentos = [
    ['Arroz', 'kg', 41, emDias(300)],
    ['Feijão', 'kg', 27, emDias(150)],
    ['Óleo de soja', 'litro', 20, emDias(120)],
    ['Macarrão', 'pacote', 40, emDias(280)],
    ['Açúcar', 'kg', 35, emDias(240)],
    ['Sal refinado', 'kg', 25, emDias(400)],
    ['Farinha de trigo', 'kg', 18, emDias(200)],
    ['Café', 'pacote', 15, emDias(180)],
    ['Leite em pó', 'pacote', 12, emDias(90)],
    ['Molho de tomate', 'unidade', 30, emDias(210)],
    ['Sardinha em lata', 'lata', 6, emDias(500)], // estoque baixo
    ['Biscoito cream cracker', 'pacote', 22, emDias(14)], // vence em breve
    ['Fubá', 'kg', 14, emDias(-20)], // vencido: a regra de validade o recusa
  ];
  alimentos.forEach(([nome, unidade, estoque, validade]) => novoAlimento.run(nome, unidade, estoque, validade));

  const novaDistribuicao = db.prepare(
    'INSERT INTO distribuicoes (beneficiario_id, alimento_id, quantidade) VALUES (?, ?, ?)'
  );
  novaDistribuicao.run(2, 1, 5);
  novaDistribuicao.run(2, 2, 3);
  novaDistribuicao.run(3, 1, 4);
});

console.log('Seed concluído: 3 usuários, 13 alimentos, 3 distribuições.');
