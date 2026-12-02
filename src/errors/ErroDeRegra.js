/**
 * Erro de regra de negócio. Camada: SERVIÇOS (usado também pelo middleware de erros).
 *
 * Por que existe: o serviço não sabe nada de HTTP; ele só lança um ErroDeRegra
 * com o status adequado, e o middleware central (middleware/erros.js) traduz
 * isso em resposta. Assim as camadas ficam separadas.
 */
class ErroDeRegra extends Error {
  /**
   * @param {number} status  código HTTP (400, 401, 403, 404, 409...)
   * @param {string} mensagem texto mostrado ao usuário
   */
  constructor(status, mensagem) {
    super(mensagem);
    this.name = 'ErroDeRegra';
    this.status = status;
  }
}

module.exports = ErroDeRegra;
