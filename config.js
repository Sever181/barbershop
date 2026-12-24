'use strict';

/* Настройки подключения.*/
require('dotenv').config();

const server = process.env.DB_SERVER || 'DESKTOP-D1SS2G0';
const database = process.env.DB_NAME || 'BarberShop';
const odbcDriver = process.env.DB_ODBC_DRIVER || 'ODBC Driver 17 for SQL Server';

/* Вход без логина и пароля*/
const connectionString =
  `Driver={${odbcDriver}};Server=${server};Database=${database};` +
  'Trusted_Connection=yes;TrustServerCertificate=yes;Encrypt=yes;';

module.exports = {
  port: Number(process.env.PORT) || 3000,
  sql: { driver: 'msnodesqlv8', server, database, connectionString, options: { trustedConnection: true } }
};
