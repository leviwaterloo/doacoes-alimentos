/**
 * Ponto de entrada: sobe o servidor HTTP. Camada: ROTAS (HTTP).
 */
require('dotenv').config();
const app = require('./app');

// Falha cedo e com mensagem clara se o .env estiver incompleto
if (!process.env.JWT_SECRET) {
  console.error('Defina JWT_SECRET no arquivo .env antes de iniciar.');
  process.exit(1);
}

const porta = process.env.PORT || 3000;
app.listen(porta, () => console.log(`Servidor rodando em http://localhost:${porta}`));
