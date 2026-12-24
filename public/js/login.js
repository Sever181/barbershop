'use strict';

/* Вход и регистрация. Данные уходят на сервер, после успеха сервер ставит cookie сессии,
   а мы переходим на страницу по роли: администратор — в админ-панель, остальные — в каталог. */
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const alertBox = document.getElementById('auth-alert');

function showError(message) {
  alertBox.textContent = message;
  alertBox.hidden = false;
}

/* Переключение вкладок «Вход» и «Регистрация» */
function showTab(tab) {
  const isLogin = tab === 'login';
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  document.getElementById('tab-login').setAttribute('aria-selected', String(isLogin));
  document.getElementById('tab-register').setAttribute('aria-selected', String(!isLogin));
  alertBox.hidden = true;
}
document.getElementById('tab-login').addEventListener('click', () => showTab('login'));
document.getElementById('tab-register').addEventListener('click', () => showTab('register'));

/* Отправка данных на сервер и переход на страницу по роли */
async function send(path, data) {
  try {
    const { user } = await api(path, { method: 'POST', body: JSON.stringify(data) });
    location.replace('/' + homeFor(user.role));
  } catch (e) {
    showError(e.message);
  }
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  if (!email || !password) return showError('Введите почту и пароль');
  send('/auth/login', { email, password });
});

registerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const password = document.getElementById('reg-password').value;
  if (password !== document.getElementById('reg-password2').value) return showError('Пароли не совпадают');
  send('/auth/register', {
    fullName: document.getElementById('reg-name').value.trim(),
    email: document.getElementById('reg-email').value.trim(),
    password
  });
});
