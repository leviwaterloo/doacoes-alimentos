/**
 * Rotas de distribuições (/api/distribuicoes). Camada: ROTAS (HTTP).
 * Beneficiário solicita e vê as suas; administrador vê todas e o relatório.
 */
const express = require('express');
const distribuicaoService = require('../services/distribuicaoService');
const { autenticar, exigirPapel } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar);

// GET /api/distribuicoes/relatorio/total -> 200 | 401 | 403
// (declarada antes de "/:id" para não ser confundida com um id)
router.get('/relatorio/total', exigirPapel('administrador'), (req, res) => {
  res.status(200).json(distribuicaoService.relatorio());
});

// GET /api/distribuicoes -> 200 | 401
router.get('/', (req, res) => res.status(200).json(distribuicaoService.listar(req.usuario)));

// GET /api/distribuicoes/:id -> 200 | 400 | 401 | 403 | 404
router.get('/:id', (req, res, next) => {
  try {
    res.status(200).json(distribuicaoService.obter(req.usuario, req.params.id));
  } catch (e) {
    next(e);
  }
});

// POST /api/distribuicoes -> 201 | 400 | 401 | 403 | 404 | 409
// O beneficiário vem do token (req.usuario.id), nunca do corpo da requisição.
router.post('/', exigirPapel('beneficiario'), (req, res, next) => {
  try {
    res.status(201).json(distribuicaoService.solicitar(req.usuario.id, req.body || {}));
  } catch (e) {
    next(e);
  }
});

module.exports = router;
