/**
 * Serviço de distribuições. Camada: SERVIÇOS.
 * Aqui vivem as REGRAS DE NEGÓCIO principais do sistema.
 */
const { transacao } = require('../data/db');
const alimentoData = require('../data/alimentoData');
const distribuicaoData = require('../data/distribuicaoData');
const ErroDeRegra = require('../errors/ErroDeRegra');
const v = require('./validacao');
const { hojeNoBrasil } = require('./datas');

/**
 * Registra a retirada de um alimento pelo beneficiário autenticado.
 *
 * REGRA 1 (principal): não se distribui mais do que há em estoque.
 * REGRA 2: alimento com validade vencida não pode ser distribuído.
 *
 * A baixa do estoque e o registro da distribuição ficam na MESMA transação:
 * se um falhar, o outro é desfeito. A baixa é atômica (UPDATE ... WHERE
 * estoque >= ?), então duas requisições simultâneas não furam o estoque.
 *
 * @param {number} beneficiarioId id do usuário vindo do TOKEN (nunca do corpo)
 * @param {{alimentoId:number,quantidade:number}} entrada
 * @returns {object} a distribuição criada (com nomes, via JOIN)
 * @throws {ErroDeRegra} 400 entrada inválida; 404 alimento inexistente;
 *         409 validade vencida ou estoque insuficiente
 */
function solicitar(beneficiarioId, entrada) {
  const alimentoId = v.inteiro(entrada.alimentoId, 'alimentoId');
  const quantidade = v.inteiro(entrada.quantidade, 'Quantidade', 1, 1000);

  return transacao(() => {
    const alimento = alimentoData.buscarPorId(alimentoId);
    if (!alimento) throw new ErroDeRegra(404, 'Alimento não encontrado.');

    // REGRA 2: validade. Comparar texto AAAA-MM-DD funciona porque o formato é ordenável.
    const hoje = hojeNoBrasil(); // data de Brasília, não UTC (ver datas.js)
    if (alimento.validade < hoje) {
      throw new ErroDeRegra(409, 'Alimento com validade vencida não pode ser distribuído.');
    }

    // REGRA 1: baixa atômica; false significa que não havia estoque suficiente
    if (!alimentoData.baixarEstoque(alimentoId, quantidade)) {
      throw new ErroDeRegra(409, `Estoque insuficiente. Disponível: ${alimento.estoque} ${alimento.unidade}.`);
    }
    const id = distribuicaoData.criar({ beneficiarioId, alimentoId, quantidade });
    return distribuicaoData.buscarPorId(id);
  });
}

/**
 * Lista distribuições: o administrador vê todas; o beneficiário só as próprias.
 * @param {{id:number,papel:string}} usuario usuário do token
 * @returns {object[]}
 */
function listar(usuario) {
  return usuario.papel === 'administrador'
    ? distribuicaoData.listarTodas()
    : distribuicaoData.listarPorBeneficiario(usuario.id);
}

/**
 * Busca uma distribuição, protegendo contra IDOR.
 *
 * Segurança (IDOR): sem esta conferência, o beneficiário poderia trocar o id
 * na URL e ver a retirada de outra pessoa. Conferimos o DONO do recurso.
 *
 * @param {{id:number,papel:string}} usuario usuário do token
 * @param {number|string} id id vindo da URL
 * @returns {object}
 * @throws {ErroDeRegra} 400 id inválido; 404 não existe; 403 se não for o dono
 */
function obter(usuario, id) {
  const d = distribuicaoData.buscarPorId(v.inteiro(id, 'id'));
  if (!d) throw new ErroDeRegra(404, 'Distribuição não encontrada.');
  if (usuario.papel !== 'administrador' && d.beneficiario_id !== usuario.id) {
    throw new ErroDeRegra(403, 'Você não tem acesso a esta distribuição.');
  }
  return d;
}

/**
 * Relatório agregado: total distribuído por alimento (só administrador).
 * @returns {object[]}
 */
function relatorio() {
  return distribuicaoData.totalPorAlimento();
}

module.exports = { solicitar, listar, obter, relatorio };
