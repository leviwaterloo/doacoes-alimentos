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
// por força bruta. Em demonstração, o limite é 20 tentativas a cada 15 minutos.
const limitarLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erro: 'Muitas tentativas de login. Tente novamente em alguns minutos.' },
});

// POST /api/auth/cadastro -> 201 | 400 | 409
router.post('/cadastro', (req, res, next) => {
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

// PUT /api/auth/senha -> 204 | 400 | 401 | 429
// Usa o mesmo limite de tentativas do login: sem ele, alguém com um token roubado
// poderia adivinhar a senha atual por força bruta.
router.put('/senha', autenticar, limitarLogin, (req, res, next) => {
  try {
    authService.alterarSenha(req.usuario.id, req.body || {});
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

module.exports = router;
