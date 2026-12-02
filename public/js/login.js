/**
 * Lógica da tela de login e cadastro. Camada: FRONT END.
 */
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const abaLogin = document.getElementById('aba-login');
const abaCadastro = document.getElementById('aba-cadastro');

// Quem já tem sessão vai direto ao painel
if (Sessao.token()) window.location.href = '/painel.html';

function mostrarAba(login) {
  formLogin.hidden = !login;
  formCadastro.hidden = login;
  abaLogin.classList.toggle('ativa', login);
  abaCadastro.classList.toggle('ativa', !login);
  limparMensagem();
}
abaLogin.addEventListener('click', () => mostrarAba(true));
abaCadastro.addEventListener('click', () => mostrarAba(false));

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
    mostrarMensagem('Conta criada! Agora é só entrar.', 'ok');
  } catch (e) {
    mostrarMensagem(e.message, 'erro');
  }
});
