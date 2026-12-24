'use strict';

/* Сервер сайта BarberShop: раздаёт страницы и отвечает на запросы к базе MS SQL Server */
const path = require('path');
const express = require('express');
const cors = require('cors');
const sql = require('mssql/msnodesqlv8'); // драйвер MS SQL с Windows-аутентификацией
const config = require('./config');
const auth = require('./auth');

const app = express();
app.use(cors());
app.use(express.json()); // JSON из тела запроса попадает в req.body

/* Подключение к БД создаётся один раз и используется всеми запросами */
let pool;
async function getPool() {
  if (!pool) pool = await new sql.ConnectionPool(config.sql).connect();
  return pool;
}

const PHONE_RE = /^\+?[0-9()\s-]{10,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SERVER_ERROR = { error: 'Ошибка сервера. Проверьте подключение к SQL Server.' };

/* ---------- Права доступа: admin видит админ-панель, user — каталог и оплату ---------- */

const homeFor = (role) => (role === 'admin' ? '/admin.html' : '/index.html');

/* Защита страниц: не вошёл — на страницу входа, чужая роль — на свою страницу */
function pageGuard(role) {
  return (req, res, next) => {
    const user = auth.getUser(req);
    if (!user) return res.redirect('/login.html');
    if (user.role !== role) return res.redirect(homeFor(user.role));
    next();
  };
}

/* Защита API: 401 — не вошёл, 403 — роль не подходит */
function requireRole(role) {
  return (req, res, next) => {
    const user = auth.getUser(req);
    if (!user) return res.status(401).json({ error: 'Войдите в аккаунт' });
    if (user.role !== role) return res.status(403).json({ error: 'Недостаточно прав' });
    req.user = user; // дальше маршрут знает, кто отправил запрос
    next();
  };
}

/* Эти маршруты стоят до express.static, поэтому проверка срабатывает раньше выдачи страницы */
app.get(['/', '/index.html', '/booking.html'], pageGuard('user'));
app.get('/admin.html', pageGuard('admin'));
app.get('/login.html', (req, res, next) => {
  const user = auth.getUser(req);
  if (user) return res.redirect(homeFor(user.role)); // уже вошёл — на свою страницу
  next();
});

app.use(express.static(path.join(__dirname, 'public'))); // стили, скрипты, картинки, страница входа

/* ---------- Вход, регистрация, выход ---------- */

/* Регистрация: новый аккаунт всегда получает роль user */
app.post('/api/auth/register', async (req, res) => {
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (fullName.length < 2 || fullName.length > 100) return res.status(400).json({ error: 'Имя должно содержать от 2 до 100 символов' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Введите корректную почту' });
  if (password.length < 6) return res.status(400).json({ error: 'Пароль должен содержать не меньше 6 символов' });

  try {
    const pool = await getPool();
    const exists = await pool.request().input('email', sql.NVarChar(100), email)
      .query('SELECT 1 FROM dbo.Users WHERE Email = @email');
    if (exists.recordset.length) return res.status(409).json({ error: 'Эта почта уже зарегистрирована' });

    // OUTPUT INSERTED.UserID возвращает номер созданного аккаунта
    const r = await pool.request()
      .input('email', sql.NVarChar(100), email)
      .input('password', sql.NVarChar(100), password)
      .input('name', sql.NVarChar(100), fullName)
      .query(`INSERT INTO dbo.Users (Email, Password, FullName, Role)
              OUTPUT INSERTED.UserID
              VALUES (@email, @password, @name, N'user')`);
    const user = { id: r.recordset[0].UserID, email, fullName, role: 'user' };
    auth.startSession(res, user);
    res.status(201).json({ user });
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* Вход по почте и паролю */
app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  try {
    const pool = await getPool();
    const r = await pool.request().input('email', sql.NVarChar(100), email)
      .query('SELECT UserID, Email, Password, FullName, Role FROM dbo.Users WHERE Email = @email');
    const row = r.recordset[0];
    // Одно и то же сообщение для неверной почты и неверного пароля
    if (!row || row.Password !== password) return res.status(401).json({ error: 'Неверная почта или пароль' });

    const user = { id: row.UserID, email: row.Email, fullName: row.FullName, role: row.Role };
    auth.startSession(res, user);
    res.json({ user });
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* Кто сейчас вошёл (страницы спрашивают при открытии) */
app.get('/api/auth/me', (req, res) => {
  const user = auth.getUser(req);
  if (!user) return res.status(401).json({ error: 'Требуется вход' });
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  auth.endSession(req, res);
  res.json({ message: 'Вы вышли из аккаунта' });
});

/* ---------- Каталог (роль user) ---------- */

app.get('/api/categories', requireRole('user'), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().query('SELECT CategoryID, CategoryName FROM dbo.Categories ORDER BY CategoryID');
    res.json(r.recordset);
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* Услуги с фильтром по категории (categoryId) и поиском по названию (search) */
app.get('/api/services', requireRole('user'), async (req, res) => {
  try {
    const request = (await getPool()).request();
    let query = `SELECT s.ServiceID, s.CategoryID, c.CategoryName, s.Title, s.Description, s.Price, s.ImageURL
                 FROM dbo.Services AS s
                 INNER JOIN dbo.Categories AS c ON c.CategoryID = s.CategoryID
                 WHERE 1 = 1`;
    // Значения передаются параметрами (@...), а не вставляются в текст запроса: так SQL-инъекция невозможна
    if (req.query.categoryId) {
      request.input('categoryId', sql.Int, req.query.categoryId);
      query += ' AND s.CategoryID = @categoryId';
    }
    if (req.query.search) {
      request.input('search', sql.NVarChar(100), '%' + req.query.search + '%');
      query += ' AND s.Title LIKE @search';
    }
    const r = await request.query(query + ' ORDER BY s.ServiceID');
    res.json(r.recordset);
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* ---------- Оплата и запись (роль user) ---------- */

/* Оплата учебная: деньги не списываются. Цена берётся из таблицы Services, а не из браузера,
   поэтому сумму оплаты подменить нельзя. */
app.post('/api/orders', requireRole('user'), async (req, res) => {
  const { serviceId } = req.body;
  const name = String(req.body.clientName || '').trim();
  const phone = String(req.body.clientPhone || '').trim();
  const date = String(req.body.orderDate || '');   // формат 2026-12-25T10:00
  const comment = String(req.body.comment || '').trim();
  const when = new Date(date);

  if (!serviceId) return res.status(400).json({ error: 'Выберите услугу' });
  if (name.length < 2 || name.length > 100) return res.status(400).json({ error: 'Имя должно содержать от 2 до 100 символов' });
  if (!PHONE_RE.test(phone)) return res.status(400).json({ error: 'Введите телефон, например +7 912 345-67-89' });
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date) || isNaN(when) || when < Date.now() - 60000) {
    return res.status(400).json({ error: 'Укажите дату и время не в прошлом' });
  }
  if (comment.length < 1 || comment.length > 500) return res.status(400).json({ error: 'Комментарий должен содержать от 1 до 500 символов' });

  try {
    const pool = await getPool();
    // INSERT ... SELECT вставляет заявку только если услуга существует и сразу берёт её цену в Amount.
    // StatusID и CreatedAt заполняются значениями по умолчанию (1 = «Новая», текущее время).
    const r = await pool.request()
      .input('userId', sql.Int, req.user.id)
      .input('serviceId', sql.Int, serviceId)
      .input('name', sql.NVarChar(100), name)
      .input('phone', sql.VarChar(20), phone)
      .input('date', sql.VarChar(19), date.replace('T', ' ') + ':00')
      .input('comment', sql.NVarChar(500), comment)
      .query(`INSERT INTO dbo.Orders (UserID, ServiceID, ClientName, ClientPhone, OrderDate, Comment, Amount, IsPaid, PaidAt)
              OUTPUT INSERTED.OrderID, INSERTED.Amount
              SELECT @userId, s.ServiceID, @name, @phone, CONVERT(DATETIME, @date, 120), @comment, s.Price, 1, GETDATE()
              FROM dbo.Services AS s
              WHERE s.ServiceID = @serviceId`);
    if (!r.recordset.length) return res.status(400).json({ error: 'Услуга не найдена' });
    res.status(201).json({ orderId: r.recordset[0].OrderID, amount: r.recordset[0].Amount });
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* ---------- Админ-панель (роль admin) ---------- */

app.get('/api/statuses', requireRole('admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().query('SELECT StatusID, StatusName FROM dbo.Statuses ORDER BY StatusID');
    res.json(r.recordset);
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* Все заявки: INNER JOIN подставляет названия услуги и статуса вместо их номеров.
   CONVERT(..., 120) возвращает дату строкой «ГГГГ-ММ-ДД чч:мм» */
app.get('/api/orders', requireRole('admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().query(`
      SELECT o.OrderID, s.Title AS ServiceTitle, o.StatusID, st.StatusName, o.ClientName, o.ClientPhone,
             o.Amount, o.IsPaid, CONVERT(VARCHAR(16), o.OrderDate, 120) AS OrderDate, o.Comment,
             CONVERT(VARCHAR(16), o.CreatedAt, 120) AS CreatedAt
      FROM dbo.Orders AS o
      INNER JOIN dbo.Services AS s  ON s.ServiceID = o.ServiceID
      INNER JOIN dbo.Statuses AS st ON st.StatusID = o.StatusID
      ORDER BY o.OrderDate DESC, o.OrderID DESC`);
    res.json(r.recordset);
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* Смена статуса заявки */
app.patch('/api/orders/:id/status', requireRole('admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('statusId', sql.Int, req.body.statusId)
      .query('UPDATE dbo.Orders SET StatusID = @statusId WHERE OrderID = @id');
    if (!r.rowsAffected[0]) return res.status(404).json({ error: 'Заявка не найдена' }); // rowsAffected — сколько строк изменено
    res.json({ message: 'Статус обновлён' });
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* Удаление заявки */
app.delete('/api/orders/:id', requireRole('admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM dbo.Orders WHERE OrderID = @id');
    if (!r.rowsAffected[0]) return res.status(404).json({ error: 'Заявка не найдена' });
    res.json({ message: 'Заявка удалена' });
  } catch (e) {
    console.error(e);
    res.status(500).json(SERVER_ERROR);
  }
});

/* ---------- Запуск ---------- */
app.listen(config.port, () => {
  console.log(`Сервер запущен, порт ${config.port}`);
  getPool()
    .then(() => console.log('Подключение к MS SQL Server установлено'))
    .catch((e) => console.log('Не удалось подключиться к MS SQL Server:', e.message));
});
