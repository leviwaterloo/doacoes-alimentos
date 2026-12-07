/**
 * Rotas de usuários (/api/usuarios). Camada: ROTAS (HTTP).
 * Só o administrador acessa: listar beneficiários e redefinir a senha de quem esqueceu.
 */
const express = require('express');
const usuarioService = require('../services/usuarioService');
const { autenticar, exigirPapel } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar, exigirPapel('administrador'));

// GET /api/usuarios -> 200 | 401 | 403
router.get('/', (req, res) => res.status(200).json(usuarioService.listarBeneficiarios()));

// POST /api/usuarios/:id/redefinir-senha -> 200 | 400 | 401 | 403 | 404
router.post('/:id/redefinir-senha', (req, res, next) => {
  try {
    res.status(200).json(usuarioService.redefinirSenha(req.params.id));
  } catch (e) {
    next(e);
  }
});

module.exports = router;
