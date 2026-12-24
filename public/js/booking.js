'use strict';

/* Оплата и запись на услугу: проверка формы и отправка заявки на сервер.
   Сумма к оплате равна цене выбранной услуги. */
const form = document.getElementById('booking-form');
const serviceSelect = document.getElementById('service');
const nameInput = document.getElementById('name');
const phoneInput = document.getElementById('phone');
const dateInput = document.getElementById('date');
const commentInput = document.getElementById('comment');
const payAmount = document.getElementById('pay-amount');
const submitBtn = document.getElementById('submit-btn');
let services = [];
let currentUser;

/* Нельзя выбрать прошедшую дату: в min записываем текущее местное время в формате ГГГГ-ММ-ДДTчч:мм */
const now = new Date();
now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
dateInput.min = now.toISOString().slice(0, 16);

/* Цена выбранной услуги */
function getPrice() {
  const service = services.find((s) => String(s.ServiceID) === serviceSelect.value);
  return service ? service.Price : null;
}

/* Показывает сумму к оплате */
function updateAmount() {
  const price = getPrice();
  payAmount.textContent = price === null ? '—' : formatPrice(price);
}

/* Список услуг из БД */
async function loadServices() {
  try {
    services = await api('/services');
    serviceSelect.innerHTML = '<option value="">Выберите услугу</option>' + services.map((s) =>
      `<option value="${s.ServiceID}">${escapeHtml(s.Title)} — ${formatPrice(s.Price)}</option>`).join('');
    // Если пришли по кнопке «Оплатить» из каталога, услуга выбирается сразу (адрес вида booking.html?serviceId=3)
    serviceSelect.value = new URLSearchParams(location.search).get('serviceId') || '';
    updateAmount();
  } catch (e) {
    showToast(e.message, true);
  }
}

/* Проверка формы: возвращает текст первой ошибки или пустую строку */
function validate() {
  if (!serviceSelect.value) return 'Выберите услугу';
  const name = nameInput.value.trim();
  if (name.length < 2 || name.length > 100) return 'Имя должно содержать от 2 до 100 символов';
  if (!isValidPhone(phoneInput.value.trim())) return 'Введите телефон, например +7 912 345-67-89';
  if (!dateInput.value) return 'Выберите дату и время';
  if (new Date(dateInput.value) < Date.now() - 60000) return 'Дата и время не могут быть в прошлом';
  const comment = commentInput.value.trim();
  if (comment.length < 1 || comment.length > 500) return 'Комментарий должен содержать от 1 до 500 символов';
  return '';
}

serviceSelect.addEventListener('change', updateAmount);

form.addEventListener('submit', async (e) => {
  e.preventDefault(); // страница не перезагружается
  const error = validate();
  if (error) return showToast(error, true);

  const price = getPrice();
  submitBtn.disabled = true; // защита от двойного нажатия
  try {
    await api('/orders', {
      method: 'POST',
      body: JSON.stringify({
        serviceId: Number(serviceSelect.value),
        clientName: nameInput.value.trim(),
        clientPhone: phoneInput.value.trim(),
        orderDate: dateInput.value,
        comment: commentInput.value.trim()
      })
    });
    showToast('Оплачено ' + formatPrice(price) + '. Вы записаны.');
    form.reset();
    nameInput.value = currentUser.fullName;
    updateAmount();
  } catch (err) {
    showToast(err.message, true);
  }
  submitBtn.disabled = false;
});

/* Старт: проверяем вход, подставляем имя из аккаунта, загружаем услуги */
initPage('user').then((user) => {
  currentUser = user;
  nameInput.value = user.fullName;
  loadServices();
});
