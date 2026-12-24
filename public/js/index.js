'use strict';

/* Главная: каталог услуг. Данные берутся из БД, фильтр и поиск работают без перезагрузки страницы */
const categoriesBox = document.getElementById('categories');
const servicesBox = document.getElementById('services');
const countBox = document.getElementById('result-count');
const searchInput = document.getElementById('search');
let categoryId = ''; // выбранная категория (пусто — все)

/* Кнопки категорий; первая кнопка «Все» сбрасывает фильтр */
function renderCategories(list) {
  const items = [{ CategoryID: '', CategoryName: 'Все' }, ...list];
  categoriesBox.innerHTML = items.map((c) =>
    `<button type="button" class="chip" data-id="${c.CategoryID}" aria-pressed="${String(c.CategoryID) === categoryId}">${escapeHtml(c.CategoryName)}</button>`
  ).join('');
}

/* Карточки услуг: map превращает каждую запись из БД в HTML, join склеивает их */
function renderServices(list) {
  countBox.textContent = 'Найдено: ' + list.length;
  if (!list.length) {
    servicesBox.innerHTML = '<p class="state">Ничего не нашли. Измените запрос или выберите другую категорию.</p>';
    return;
  }
  servicesBox.innerHTML = list.map((s) => `
    <article class="card">
      <img class="card-img" src="${escapeHtml(s.ImageURL)}" alt="">
      <div class="card-body">
        <span class="card-cat">${escapeHtml(s.CategoryName)}</span>
        <h3>${escapeHtml(s.Title)}</h3>
        <p class="card-desc">${escapeHtml(s.Description)}</p>
        <div class="card-foot">
          <span class="price">${formatPrice(s.Price)}</span>
          <a class="btn" href="booking.html?serviceId=${s.ServiceID}">Записаться</a>
        </div>
      </div>
    </article>`).join('');
}

/* Загружает услуги с учётом категории и текста поиска */
async function loadServices() {
  const params = new URLSearchParams(); // соберёт строку запроса: ?categoryId=1&search=борода
  if (categoryId) params.set('categoryId', categoryId);
  if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
  try {
    renderServices(await api('/services?' + params));
  } catch (e) {
    servicesBox.innerHTML = `<p class="state error">${escapeHtml(e.message)}</p>`;
  }
}

/* Клик по категории (один обработчик на весь блок кнопок) */
categoriesBox.addEventListener('click', (e) => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  categoryId = btn.dataset.id;
  categoriesBox.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
  loadServices();
});

/* Поиск по названию: событие input срабатывает при каждом изменении текста */
searchInput.addEventListener('input', loadServices);

/* Старт: проверяем вход, затем загружаем категории и услуги */
initPage('user').then(async () => {
  try {
    renderCategories(await api('/categories'));
  } catch (e) {
    servicesBox.innerHTML = `<p class="state error">${escapeHtml(e.message)}</p>`;
    return;
  }
  loadServices();
});
