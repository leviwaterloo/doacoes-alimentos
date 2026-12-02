/**
 * Rotas de autenticação (/api/auth). Camada: ROTAS (HTTP).
 * Rota fina: só lê a requisição, chama o serviço e devolve o status.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const authService = require('../services/authService');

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

module.exports = router;
