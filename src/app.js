/**
 * Monta o aplicativo Express (middlewares, rotas, front end e erros).
 * Camada: ROTAS (HTTP). Separado do server.js para poder ser testado.
 */
const path = require('path');
const express = require('express');
const helmet = require('helmet');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const alimentoRoutes = require('./routes/alimentoRoutes');
const distribuicaoRoutes = require('./routes/distribuicaoRoutes');
const usuarioRoutes = require('./routes/usuarioRoutes');
const { naoEncontrado, tratarErros } = require('./middleware/erros');

const app = express();

// Segurança: helmet adiciona cabeçalhos HTTP de proteção (ex.: contra XSS e clickjacking)
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      // desliga só o redirecionamento forçado para https, que atrapalha em http://localhost
      directives: { 'upgrade-insecure-requests': null },
    },
  })
);
// Limita o tamanho do corpo para evitar abuso com requisições gigantes
app.use(express.json({ limit: '10kb' }));

// API
app.use('/api/auth', authRoutes);
app.use('/api/alimentos', alimentoRoutes);
app.use('/api/distribuicoes', distribuicaoRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api', naoEncontrado);

// Front end estático, servido pelo próprio Express
app.use(express.static(path.join(__dirname, '../public')));

app.use(tratarErros); // sempre por último

module.exports = app;
