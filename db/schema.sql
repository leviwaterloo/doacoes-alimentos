-- Esquema do banco (camada de DADOS).
-- Três tabelas: usuarios, alimentos e distribuicoes.
-- A regra principal (não distribuir mais que o estoque) é protegida AQUI,
-- pelo CHECK(estoque >= 0), além da verificação no serviço.

PRAGMA foreign_keys = ON; -- SQLite só respeita chave estrangeira se isto estiver ligado

CREATE TABLE IF NOT EXISTS usuarios (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  nome       TEXT NOT NULL,
  -- UNIQUE: impede dois cadastros com o mesmo e-mail, mesmo com requisições simultâneas
  email      TEXT NOT NULL UNIQUE,
  -- guardamos só o hash bcrypt, nunca a senha
  senha_hash TEXT NOT NULL,
  -- CHECK: só existem dois papéis válidos
  papel      TEXT NOT NULL CHECK (papel IN ('administrador', 'beneficiario'))
);

CREATE TABLE IF NOT EXISTS alimentos (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  nome     TEXT NOT NULL UNIQUE,
  unidade  TEXT NOT NULL,
  -- REGRA PRINCIPAL: o banco recusa estoque negativo, mesmo se o código falhar
  estoque  INTEGER NOT NULL CHECK (estoque >= 0),
  validade TEXT NOT NULL -- formato AAAA-MM-DD
);

CREATE TABLE IF NOT EXISTS distribuicoes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  beneficiario_id INTEGER NOT NULL REFERENCES usuarios(id),
  alimento_id     INTEGER NOT NULL REFERENCES alimentos(id),
  quantidade      INTEGER NOT NULL CHECK (quantidade > 0),
  criada_em       TEXT NOT NULL DEFAULT (datetime('now'))
);
