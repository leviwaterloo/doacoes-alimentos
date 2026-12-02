/**
 * Rotas de alimentos (/api/alimentos). Camada: ROTAS (HTTP).
 * Leitura: qualquer usuário logado. Escrita: só administrador.
 */
const express = require('express');
const alimentoService = require('../services/alimentoService');
const { autenticar, exigirPapel } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar); // todas as rotas deste arquivo exigem login

// GET /api/alimentos -> 200 | 401
router.get('/', (req, res) => res.status(200).json(alimentoService.listar()));

// GET /api/alimentos/:id -> 200 | 400 | 401 | 404
router.get('/:id', (req, res, next) => {
  try {
    res.status(200).json(alimentoService.obter(req.params.id));
  } catch (e) {
    next(e);
  }
});

// POST /api/alimentos -> 201 | 400 | 401 | 403 | 409
router.post('/', exigirPapel('administrador'), (req, res, next) => {
  try {
    res.status(201).json(alimentoService.criar(req.body || {}));
  } catch (e) {
    next(e);
  }
});

// PUT /api/alimentos/:id -> 200 | 400 | 401 | 403 | 404 | 409
router.put('/:id', exigirPapel('administrador'), (req, res, next) => {
  try {
    res.status(200).json(alimentoService.atualizar(req.params.id, req.body || {}));
  } catch (e) {
    next(e);
  }
});

// DELETE /api/alimentos/:id -> 204 | 400 | 401 | 403 | 404 | 409
router.delete('/:id', exigirPapel('administrador'), (req, res, next) => {
  try {
    alimentoService.remover(req.params.id);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

module.exports = router;
