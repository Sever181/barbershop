'use strict';

/* Общие функции для всех страниц */

/* Запрос к серверу: возвращает JSON или бросает ошибку с понятным текстом */
async function api(path, options = {}) {
  let response;
  try {
    response = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch (e) {
    throw new Error('Нет связи с сервером. Запустите его командой npm start.');
  }
  const data = await response.json().catch(() => ({}));
  // 401 вне входа значит, что сессия закончилась
  if (response.status === 401 && !path.startsWith('/auth/')) location.replace('/login.html');
  if (!response.ok) throw new Error(data.error || 'Ошибка сервера');
  return data;
}

/* Защита от XSS: опасные символы из БД заменяются на безопасные перед вставкой в HTML */
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/* 1200 -> «1 200 ₽» */
function formatPrice(value) {
  return Number(value).toLocaleString('ru-RU') + ' ₽';
}

/* «2026-12-25 10:00» -> «25.12.2026 10:00» */
function formatDate(text) {
  return text.slice(8, 10) + '.' + text.slice(5, 7) + '.' + text.slice(0, 4) + ' ' + text.slice(11, 16);
}

/* Телефон: необязательный +, затем цифры, пробелы, скобки и дефисы (10–20 символов) */
function isValidPhone(phone) {
  return /^\+?[0-9()\s-]{10,20}$/.test(phone);
}

/* Всплывающее уведомление в правом нижнем углу */
function showToast(message, isError) {
  const toast = document.createElement('div');
  toast.className = 'toast' + (isError ? ' error' : '');
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

/* Страница по роли: администратор — админ-панель, остальные — каталог */
function homeFor(role) {
  return role === 'admin' ? 'admin.html' : 'index.html';
}

/* Проверка входа при открытии страницы. Не вошёл — на страницу входа, чужая роль — на свою страницу.
   Иначе рисует меню и возвращает пользователя. */
async function initPage(role) {
  try {
    const { user } = await api('/auth/me');
    if (user.role === role) {
      renderNav(user);
      return user;
    }
    location.replace('/' + homeFor(user.role));
  } catch (e) {
    location.replace('/login.html');
  }
  return new Promise(() => {}); // остальной код страницы не выполняется
}

/* Меню зависит от роли */
function renderNav(user) {
  const links = user.role === 'admin'
    ? [['admin.html', 'Администратор']]
    : [['index.html', 'Услуги'], ['booking.html', 'Записаться']];
  const here = location.pathname.split('/').pop() || 'index.html';
  document.getElementById('nav').innerHTML =
    links.map(([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ''}>${label}</a>`).join('') +
    (user.role === 'user' ? `<span class="nav-user">${escapeHtml(user.fullName)}</span>` : '') +
    '<button type="button" class="nav-logout" id="logout-btn">Выйти</button>';

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await api('/auth/logout', { method: 'POST' });
    location.replace('/login.html');
  });
}
