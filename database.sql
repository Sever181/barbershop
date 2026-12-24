
USE master;
GO
IF DB_ID(N'BarberShop') IS NULL
    CREATE DATABASE BarberShop;
GO
USE BarberShop;
GO


--Пользователи сайта.
CREATE TABLE dbo.Users (
    UserID       INT           NOT NULL IDENTITY(1,1),
    Email        NVARCHAR(100) NOT NULL,
    Password     NVARCHAR(100) NOT NULL,
    FullName     NVARCHAR(100) NOT NULL,
    Role         NVARCHAR(20)  NOT NULL CONSTRAINT DF_Users_Role DEFAULT N'user',
    CreatedAt    DATETIME      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT GETDATE(),
    CONSTRAINT PK_Users       PRIMARY KEY (UserID),
    CONSTRAINT UQ_Users_Email UNIQUE (Email),                      
    CONSTRAINT CK_Users_Role  CHECK (Role IN (N'admin', N'user'))  
);
GO

-- Категории услуг
CREATE TABLE dbo.Categories (
    CategoryID   INT           NOT NULL IDENTITY(1,1),
    CategoryName NVARCHAR(100) NOT NULL,
    CONSTRAINT PK_Categories      PRIMARY KEY (CategoryID),
    CONSTRAINT UQ_Categories_Name UNIQUE (CategoryName)
);
GO

--Услуги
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

--Статусы заявок 
CREATE TABLE dbo.Statuses (
    StatusID   INT          NOT NULL IDENTITY(1,1),
    StatusName NVARCHAR(50) NOT NULL,
    CONSTRAINT PK_Statuses      PRIMARY KEY (StatusID),
    CONSTRAINT UQ_Statuses_Name UNIQUE (StatusName)
);
GO

--Заявки. 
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

--Аккаунты
INSERT INTO dbo.Users (Email, Password, FullName, Role) VALUES
(N'gogodzejstanislav@gmail.com', N'sever1', N'Администратор', N'admin'),
(N'stanislavgogodzej@gmail.com', N'sever2', N'Станислав', N'user');
GO

--Статусы 
INSERT INTO dbo.Statuses (StatusName) VALUES
(N'Новая'), (N'В работе'), (N'Выполнена'), (N'Отменена');
GO

--Категории
INSERT INTO dbo.Categories (CategoryName) VALUES
(N'Стрижки'), (N'Борода'), (N'Комплексные услуги');
GO

--Услуги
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

--Заявки пользователя
INSERT INTO dbo.Orders (UserID, ServiceID, StatusID, ClientName, ClientPhone, OrderDate, Comment, Amount, IsPaid, PaidAt) VALUES
(2, 1, 3, N'Иван Петров',      '+7 912 345-67-89', DATEADD(HOUR, 11, DATEADD(DAY, -3, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Пожелание: покороче по бокам', 1200.00, 1, GETDATE()),
(2, 7, 3, N'Алексей Смирнов',  '+7 905 111-22-33', DATEADD(HOUR, 15, DATEADD(DAY, -2, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Борода короткая, без усов',     1900.00, 1, GETDATE()),
(2, 5, 2, N'Дмитрий Козлов',   '+7 920 555-44-33', DATEADD(HOUR, 12, DATEADD(DAY,  0, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Первый раз у вас',             1300.00, 1, GETDATE()),
(2, 4, 1, N'Сергей Новиков',   '+7 999 000-11-22', DATEADD(HOUR, 17, DATEADD(DAY,  1, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Хочу форму «шкиперская»',      900.00,  1, GETDATE()),
(2, 8, 1, N'Михаил Орлов',     '+7 977 888-77-66', DATEADD(HOUR, 10, DATEADD(DAY,  2, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Сыну 8 лет',                   2000.00, 1, GETDATE()),
(2, 2, 4, N'Андрей Волков',    '+7 933 222-33-44', DATEADD(HOUR, 19, DATEADD(DAY, -1, CAST(CAST(GETDATE() AS DATE) AS DATETIME))), N'Клиент отменил по телефону',   800.00,  0, NULL);
GO


