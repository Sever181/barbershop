/* =====================================================================
   BarberShop — учебная практика ПМ.01
   Скрипт для SQL Server Management Studio (SSMS).
   Запускать целиком (F5). Повторный запуск пересоздаёт таблицы
   (все данные, включая добавленные заявки и аккаунты, будут удалены).
   Таблицы: Users, Categories, Services, Statuses, Orders.
   ===================================================================== */

-- 1. Создание базы данных (если ещё нет)
USE master;
GO
IF DB_ID(N'BarberShop') IS NULL
    CREATE DATABASE BarberShop;
GO
USE BarberShop;
GO

-- 2. Удаление старых таблиц (сначала дочерние, чтобы не нарушить внешние ключи)
IF OBJECT_ID(N'dbo.Orders', N'U')     IS NOT NULL DROP TABLE dbo.Orders;
IF OBJECT_ID(N'dbo.Services', N'U')   IS NOT NULL DROP TABLE dbo.Services;
IF OBJECT_ID(N'dbo.Statuses', N'U')   IS NOT NULL DROP TABLE dbo.Statuses;
IF OBJECT_ID(N'dbo.Categories', N'U') IS NOT NULL DROP TABLE dbo.Categories;
IF OBJECT_ID(N'dbo.Users', N'U')      IS NOT NULL DROP TABLE dbo.Users;
GO

-- 3. Пользователи сайта. Пароль хранится в открытом виде в столбце Password (так задано в требованиях).
--    Role: 'admin' видит только админ-панель, 'user' видит каталог и оплату услуг.
CREATE TABLE dbo.Users (
    UserID       INT           NOT NULL IDENTITY(1,1),
    Email        NVARCHAR(100) NOT NULL,
    Password     NVARCHAR(100) NOT NULL,
    FullName     NVARCHAR(100) NOT NULL,
    Role         NVARCHAR(20)  NOT NULL CONSTRAINT DF_Users_Role DEFAULT N'user',
    CreatedAt    DATETIME      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT GETDATE(),
    CONSTRAINT PK_Users       PRIMARY KEY (UserID),
    CONSTRAINT UQ_Users_Email UNIQUE (Email),                       -- одна почта = один аккаунт
    CONSTRAINT CK_Users_Role  CHECK (Role IN (N'admin', N'user'))   -- допустимы только две роли
);
GO

-- 4. Категории услуг (справочник)
CREATE TABLE dbo.Categories (
    CategoryID   INT           NOT NULL IDENTITY(1,1),
    CategoryName NVARCHAR(100) NOT NULL,
    CONSTRAINT PK_Categories      PRIMARY KEY (CategoryID),
    CONSTRAINT UQ_Categories_Name UNIQUE (CategoryName)
);
GO

-- 5. Услуги (связь многие-к-одному с Categories)
CREATE TABLE dbo.Services (
    ServiceID   INT            NOT NULL IDENTITY(1,1),
    CategoryID  INT            NOT NULL,
    Title       NVARCHAR(150)  NOT NULL,
    Description NVARCHAR(500)  NULL,
    Price       DECIMAL(10,2)  NOT NULL,
    ImageURL    NVARCHAR(255)  NULL,
    CONSTRAINT PK_Services            PRIMARY KEY (ServiceID),
    CONSTRAINT FK_Services_Categories FOREIGN KEY (CategoryID) REFERENCES dbo.Categories(CategoryID),
    CONSTRAINT CK_Services_Price      CHECK (Price >= 0)
);
GO

-- 6. Статусы заявок (справочник)
CREATE TABLE dbo.Statuses (
    StatusID   INT          NOT NULL IDENTITY(1,1),
    StatusName NVARCHAR(50) NOT NULL,
    CONSTRAINT PK_Statuses      PRIMARY KEY (StatusID),
    CONSTRAINT UQ_Statuses_Name UNIQUE (StatusName)
);
GO

-- 7. Заявки. Связаны с Users (кто оформил), Services (какая услуга) и Statuses (этап).
--    Amount — цена услуги на момент оплаты, IsPaid / PaidAt — признак и время оплаты.
CREATE TABLE dbo.Orders (
    OrderID     INT           NOT NULL IDENTITY(1,1),
    UserID      INT           NOT NULL,
    ServiceID   INT           NOT NULL,
    StatusID    INT           NOT NULL CONSTRAINT DF_Orders_StatusID DEFAULT 1,
    ClientName  NVARCHAR(100) NOT NULL,
    ClientPhone VARCHAR(20)   NOT NULL,
    OrderDate   DATETIME      NOT NULL,
    Comment     NVARCHAR(500) NULL,
    Amount      DECIMAL(10,2) NOT NULL,
    IsPaid      BIT           NOT NULL CONSTRAINT DF_Orders_IsPaid DEFAULT 0,
    PaidAt      DATETIME      NULL,
    CreatedAt   DATETIME      NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT GETDATE(),
    CONSTRAINT PK_Orders          PRIMARY KEY (OrderID),
    CONSTRAINT FK_Orders_Users    FOREIGN KEY (UserID)    REFERENCES dbo.Users(UserID),
    CONSTRAINT FK_Orders_Services FOREIGN KEY (ServiceID) REFERENCES dbo.Services(ServiceID),
    CONSTRAINT FK_Orders_Statuses FOREIGN KEY (StatusID)  REFERENCES dbo.Statuses(StatusID),
    CONSTRAINT CK_Orders_ClientName CHECK (LEN(LTRIM(RTRIM(ClientName))) >= 2),
    CONSTRAINT CK_Orders_Amount     CHECK (Amount >= 0)
);
GO

-- 8. Тестовые данные: аккаунты (UserID 1 — администратор, UserID 2 — обычный пользователь).
INSERT INTO dbo.Users (Email, Password, FullName, Role) VALUES
(N'gogodzejstanislav@gmail.com', N'sever1', N'Администратор', N'admin'),
(N'stanislavgogodzej@gmail.com', N'sever2', N'Станислав', N'user');
GO

-- 9. Тестовые данные: статусы (порядок важен: «Новая» получает StatusID = 1)
INSERT INTO dbo.Statuses (StatusName) VALUES
(N'Новая'), (N'В работе'), (N'Выполнена'), (N'Отменена');
GO

-- 10. Тестовые данные: категории
INSERT INTO dbo.Categories (CategoryName) VALUES
(N'Стрижки'), (N'Борода'), (N'Комплексные услуги');
GO

-- 11. Тестовые данные: услуги (CategoryID: 1 — Стрижки, 2 — Борода, 3 — Комплексные)
INSERT INTO dbo.Services (CategoryID, Title, Description, Price, ImageURL) VALUES
(1, N'Мужская стрижка',            N'Классическая или современная стрижка ножницами и машинкой с мытьём головы и укладкой.', 1200.00, N'img/haircut.svg'),
(1, N'Стрижка машинкой',           N'Быстрая стрижка под одну или несколько насадок, оформление контура и висков.',          800.00,  N'img/haircut.svg'),
(1, N'Детская стрижка',            N'Аккуратная стрижка для мальчиков до 12 лет. Мастер находит подход к любому характеру.', 900.00,  N'img/haircut.svg'),
(2, N'Моделирование бороды',       N'Подбор формы под овал лица, коррекция длины, чёткие линии щёк и шеи.',                  900.00,  N'img/beard.svg'),
(2, N'Королевское бритьё',         N'Бритьё опасной бритвой с горячим полотенцем, пеной и успокаивающим бальзамом.',         1300.00, N'img/beard.svg'),
(2, N'Уход за бородой и усами',    N'Мытьё, масло, бальзам и воск для усов. Борода становится мягкой и послушной.',          700.00,  N'img/beard.svg'),
(3, N'Комплекс «Стрижка + борода»',N'Мужская стрижка и моделирование бороды за один визит со скидкой.',                       1900.00, N'img/combo.svg'),
(3, N'Отец и сын',                 N'Две стрижки в одно время у двух мастеров. Для сына до 12 лет.',                         2000.00, N'img/combo.svg'),
(3, N'VIP: стрижка, борода, укладка', N'Полный образ: стрижка, борода, королевское бритьё шеи, укладка и уход.',             2800.00, N'img/combo.svg');
GO

-- 12. Тестовые данные: заявки пользователя UserID = 2 (даты считаются от текущего дня).
--     Отменённая заявка не оплачена (IsPaid = 0), остальные оплачены.
INSERT INTO dbo.Orders (UserID, ServiceID, StatusID, ClientName, ClientPhone, OrderDate, Comment, Amount, IsPaid, PaidAt) VALUES
(2, 1, 3, N'Иван Петров',      '+7 912 345-67-89', DATEADD(HOUR, 11, DATEADD(DAY, -3, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Пожелание: покороче по бокам', 1200.00, 1, GETDATE()),
(2, 7, 3, N'Алексей Смирнов',  '+7 905 111-22-33', DATEADD(HOUR, 15, DATEADD(DAY, -2, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Борода короткая, без усов',     1900.00, 1, GETDATE()),
(2, 5, 2, N'Дмитрий Козлов',   '+7 920 555-44-33', DATEADD(HOUR, 12, DATEADD(DAY,  0, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Первый раз у вас',             1300.00, 1, GETDATE()),
(2, 4, 1, N'Сергей Новиков',   '+7 999 000-11-22', DATEADD(HOUR, 17, DATEADD(DAY,  1, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Хочу форму «шкиперская»',      900.00,  1, GETDATE()),
(2, 8, 1, N'Михаил Орлов',     '+7 977 888-77-66', DATEADD(HOUR, 10, DATEADD(DAY,  2, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Сыну 8 лет',                   2000.00, 1, GETDATE()),
(2, 2, 4, N'Андрей Волков',    '+7 933 222-33-44', DATEADD(HOUR, 19, DATEADD(DAY, -1, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Клиент отменил по телефону',   800.00,  0, NULL);
GO

/* =====================================================================
   ДЕМОНСТРАЦИОННЫЕ ЗАПРОСЫ (раскомментируйте нужный и выполните)
   ===================================================================== */

-- INNER JOIN: все заявки с названиями услуг и статусов и почтой аккаунта
-- SELECT o.OrderID, u.Email, o.ClientName, o.ClientPhone, s.Title AS ServiceTitle, o.Amount, o.IsPaid,
--        st.StatusName, o.OrderDate, o.Comment, o.CreatedAt
-- FROM dbo.Orders AS o
-- INNER JOIN dbo.Users AS u     ON u.UserID = o.UserID
-- INNER JOIN dbo.Services AS s  ON s.ServiceID = o.ServiceID
-- INNER JOIN dbo.Statuses AS st ON st.StatusID = o.StatusID
-- ORDER BY o.OrderDate DESC;

-- WHERE: услуги категории «Стрижки» (CategoryID = 1)
-- SELECT ServiceID, CategoryID, Title, Price
-- FROM dbo.Services
-- WHERE CategoryID = 1;

-- WHERE + JOIN: услуги категории «Борода» по названию категории
-- SELECT s.Title, s.Price, c.CategoryName
-- FROM dbo.Services AS s
-- INNER JOIN dbo.Categories AS c ON c.CategoryID = s.CategoryID
-- WHERE c.CategoryName = N'Борода';

-- Аккаунты: почты, пароли и роли
-- SELECT UserID, Email, Password, FullName, Role FROM dbo.Users;
