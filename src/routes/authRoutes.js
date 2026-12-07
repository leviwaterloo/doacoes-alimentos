/**
 * Rotas de autenticação (/api/auth). Camada: ROTAS (HTTP).
 * Rota fina: só lê a requisição, chama o serviço e devolve o status.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const authService = require('../services/authService');
const { autenticar } = require('../middleware/auth');

const router = express.Router();

// Segurança: limita tentativas de login por IP, dificultando adivinhar senhas
// por força bruta. O limite é de 20 tentativas FALHAS a cada 15 minutos: as que dão
// certo não contam (skipSuccessfulRequests), senão um uso normal, como uma
// apresentação com vários logins, seria bloqueado.
const limitarLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erro: 'Muitas tentativas de login. Tente novamente em alguns minutos.' },
});

// Segurança: limita também o cadastro por IP, para ninguém criar milhares de contas.
const limitarCadastro = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erro: 'Muitos cadastros em pouco tempo. Tente novamente em alguns minutos.' },
});

// POST /api/auth/cadastro -> 201 | 400 | 409 | 429
router.post('/cadastro', limitarCadastro, (req, res, next) => {
  try {
    res.status(201).json(authService.cadastrar(req.body || {}));
  } catch (e) {
    next(e);
  }
});

// POST /api/auth/login -> 200 | 400 | 401 | 429
router.post('/login', limitarLogin, (req, res, next) => {
  try {
    res.status(200).json(authService.login(req.body || {}));
  } catch (e) {
    next(e);
  }
});

// PUT /api/auth/senha -> 200 (devolve o token novo) | 400 | 401 | 404 | 429
// Usa o mesmo limite de tentativas do login: sem ele, alguém com um token roubado
// poderia adivinhar a senha atual por força bruta.
router.put('/senha', autenticar, limitarLogin, (req, res, next) => {
  try {
    res.status(200).json(authService.alterarSenha(req.usuario.id, req.body || {}));
  } catch (e) {
    next(e);
  }
});

module.exports = router;
