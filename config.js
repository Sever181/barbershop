'use strict';

/* Настройки подключения. Значения можно переопределить в файле .env, по умолчанию — сервер и база из задания */
require('dotenv').config();

const server = process.env.DB_SERVER || 'DESKTOP-D1SS2G0';
const database = process.env.DB_NAME || 'BarberShop';
const odbcDriver = process.env.DB_ODBC_DRIVER || 'ODBC Driver 17 for SQL Server';

/* Trusted_Connection=yes — вход под текущим пользователем Windows (без логина и пароля)
   Encrypt=yes — шифрование, TrustServerCertificate=yes — доверять сертификату сервера */
const connectionString =
  `Driver={${odbcDriver}};Server=${server};Database=${database};` +
  'Trusted_Connection=yes;TrustServerCertificate=yes;Encrypt=yes;';

module.exports = {
  port: Number(process.env.PORT) || 3000,
  sql: { driver: 'msnodesqlv8', server, database, connectionString, options: { trustedConnection: true } }
};
