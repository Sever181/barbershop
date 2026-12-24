'use strict';

/* Админ-панель: таблица заявок, смена статуса и удаление */
const tbody = document.getElementById('orders-body');
const tableWrap = document.getElementById('table-wrap');
const message = document.getElementById('orders-state'); // пустое состояние и ошибки
const countBox = document.getElementById('orders-count');
let statuses = []; // справочник статусов для выпадающих списков

/* Выпадающий список статуса; текущий статус отмечен как selected */
function statusSelect(order) {
  const options = statuses.map((s) =>
    `<option value="${s.StatusID}"${s.StatusID === order.StatusID ? ' selected' : ''}>${escapeHtml(s.StatusName)}</option>`
  ).join('');
  return `<select class="status-select" data-id="${order.OrderID}" data-status="${order.StatusID}">${options}</select>`;
}

/* Строки таблицы. data-label нужен CSS: на узком экране подпись колонки показывается рядом со значением */
function render(orders) {
  countBox.textContent = 'Всего заявок: ' + orders.length;
  tableWrap.hidden = !orders.length;
  message.innerHTML = orders.length ? '' : '<p class="state">Заявок пока нет.</p>';
  tbody.innerHTML = orders.map((o) => `
    <tr>
      <td data-label="№">${o.OrderID}</td>
      <td data-label="Клиент">${escapeHtml(o.ClientName)}</td>
      <td data-label="Телефон">${escapeHtml(o.ClientPhone)}</td>
      <td data-label="Услуга">${escapeHtml(o.ServiceTitle)}</td>
      <td data-label="Оплата">${o.IsPaid ? 'Оплачено, ' + formatPrice(o.Amount) : 'Не оплачено'}</td>
      <td data-label="Статус">${statusSelect(o)}</td>
      <td data-label="Дата записи">${formatDate(o.OrderDate)}</td>
      <td data-label="Комментарий" class="comment">${escapeHtml(o.Comment)}</td>
      <td data-label="Создано">${formatDate(o.CreatedAt)}</td>
      <td data-label="Действие"><button type="button" class="btn btn-danger" data-delete="${o.OrderID}">Удалить</button></td>
    </tr>`).join('');
}

/* Загружает заявки из БД и перерисовывает таблицу */
async function load() {
  try {
    if (!statuses.length) statuses = await api('/statuses');
    render(await api('/orders'));
  } catch (e) {
    tableWrap.hidden = true;
    message.innerHTML = `<p class="state error">${escapeHtml(e.message)}</p>`;
  }
}

/* Смена статуса: PATCH /api/orders/:id/status. Один обработчик на всю таблицу */
tbody.addEventListener('change', async (e) => {
  const select = e.target.closest('.status-select');
  if (!select) return;
  try {
    await api(`/orders/${select.dataset.id}/status`, { method: 'PATCH', body: JSON.stringify({ statusId: Number(select.value) }) });
    showToast('Статус обновлён');
  } catch (err) {
    showToast(err.message, true);
  }
  load(); // таблица всегда показывает актуальные данные из БД
});

/* Удаление: DELETE /api/orders/:id */
tbody.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-delete]');
  if (!btn || !confirm('Удалить заявку №' + btn.dataset.delete + '?')) return;
  try {
    await api('/orders/' + btn.dataset.delete, { method: 'DELETE' });
    showToast('Заявка удалена');
  } catch (err) {
    showToast(err.message, true);
  }
  load();
});

initPage('admin').then(load);
