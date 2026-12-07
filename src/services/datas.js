/**
 * Utilitários de data. Camada: SERVIÇOS.
 */

// A despensa funciona no horário de Brasília. Por que não usar UTC: depois das 21h
// em Brasília o "hoje" em UTC já é o dia seguinte, e um alimento que vence hoje
// seria recusado como vencido ainda dentro da validade.
const FUSO = 'America/Sao_Paulo';

/**
 * @returns {string} a data de hoje em Brasília, no formato AAAA-MM-DD
 */
function hojeNoBrasil() {
  return new Date().toLocaleDateString('en-CA', { timeZone: FUSO }); // en-CA já sai como AAAA-MM-DD
}

module.exports = { hojeNoBrasil };
