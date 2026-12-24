'use strict';

/* Сессии: после входа сервер выдаёт браузеру случайный ключ в cookie и помнит, чей это ключ */
const crypto = require('crypto');

const sessions = new Map(); // ключ сессии -> данные пользователя

/* Создаёт сессию и отправляет ключ браузеру в cookie */
function startSession(res, user) {
  const sid = crypto.randomBytes(16).toString('hex');
  sessions.set(sid, user);
  res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Lax; Path=/`);
}

/* Берёт ключ сессии из cookie запроса */
function getSid(req) {
  const match = /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
  return match && match[1];
}

/* Возвращает пользователя, который вошёл (или undefined) */
function getUser(req) {
  return sessions.get(getSid(req));
}

/* Выход: удаляем сессию и cookie */
function endSession(req, res) {
  sessions.delete(getSid(req));
  res.setHeader('Set-Cookie', 'sid=; Path=/; Max-Age=0');
}

module.exports = { startSession, getUser, endSession };
