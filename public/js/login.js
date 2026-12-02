/**
 * Lógica da tela de login e cadastro. Camada: FRONT END.
 */
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');

// Quem já tem sessão vai direto ao painel
if (Sessao.token()) window.location.href = '/painel.html';

/**
 * Alterna entre os formulários de entrar e de criar conta.
 * @param {boolean} login true mostra o login; false mostra o cadastro
 */
function mostrarAba(login) {
  formLogin.hidden = !login;
  formCadastro.hidden = login;
  document.getElementById('alternar-login').hidden = !login;
  document.getElementById('alternar-cadastro').hidden = login;
  document.getElementById('titulo-entrada').textContent = login ? 'Entrar' : 'Criar conta';
  document.getElementById('sub-entrada').textContent = login
    ? 'Use o e-mail e a senha da sua conta.'
    : 'Contas novas podem solicitar retiradas de alimentos.';
  limparMensagem();
}
document.getElementById('aba-login').addEventListener('click', () => mostrarAba(true));
document.getElementById('aba-cadastro').addEventListener('click', () => mostrarAba(false));

ligarFormulario(formLogin, async () => {
  limparMensagem();
  try {
    const r = await api('POST', '/auth/login', {
      email: document.getElementById('login-email').value,
      senha: document.getElementById('login-senha').value,
    });
    Sessao.salvar(r.token, r.usuario);
    window.location.href = '/painel.html';
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
});

ligarFormulario(formCadastro, async () => {
  limparMensagem();
  try {
    await api('POST', '/auth/cadastro', {
      nome: document.getElementById('cad-nome').value,
      email: document.getElementById('cad-email').value,
      senha: document.getElementById('cad-senha').value,
    });
    formCadastro.reset();
    mostrarAba(true);
    mostrarMensagem('Conta criada. Agora é só entrar.', 'ok');
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
});
