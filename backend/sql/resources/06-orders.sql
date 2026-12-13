SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
GO

IF OBJECT_ID(N'transactions.Orders', N'U') IS NULL
BEGIN
    IF OBJECT_ID(N'dbo.Orders', N'U') IS NOT NULL
    BEGIN
        THROW 51000, N'dbo.Orders exists. Review it before creating transactions.Orders.', 1;
    END;

    CREATE TABLE transactions.Orders (
        OrderId UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Orders_OrderId DEFAULT (NEWSEQUENTIALID()),
        CustomerId INT NOT NULL,
        OrderDate DATETIME2 NOT NULL CONSTRAINT DF_Orders_OrderDate DEFAULT (SYSUTCDATETIME()),
        TotalAmount DECIMAL(18,2) NOT NULL,
        ShippingAmount DECIMAL(18,2) NOT NULL CONSTRAINT DF_Orders_ShippingAmount DEFAULT (0),
        [Status] INT NOT NULL,
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CreatedByUserId INT NULL,
        IdempotencyKey NVARCHAR(150) NULL,
        RequestHash VARBINARY(32) NULL,
        CONSTRAINT PK_Orders PRIMARY KEY (OrderId),
        CONSTRAINT CK_Orders_TotalAmount CHECK (TotalAmount >= 0)
    );
END;

IF COL_LENGTH(N'transactions.Orders', N'ShippingAmount') IS NULL
BEGIN
    ALTER TABLE transactions.Orders ADD ShippingAmount DECIMAL(18,2) NOT NULL
        CONSTRAINT DF_Orders_ShippingAmount DEFAULT (0);
END;

IF COL_LENGTH(N'transactions.Orders', N'CreatedAt') IS NULL
BEGIN
    ALTER TABLE transactions.Orders ADD CreatedAt DATETIME2 NOT NULL
        CONSTRAINT DF_Orders_CreatedAt DEFAULT (SYSUTCDATETIME());
END;

IF COL_LENGTH(N'transactions.Orders', N'IdempotencyKey') IS NULL
BEGIN
    ALTER TABLE transactions.Orders ADD IdempotencyKey NVARCHAR(150) NULL;
END;

IF COL_LENGTH(N'transactions.Orders', N'RequestHash') IS NULL
BEGIN
    ALTER TABLE transactions.Orders ADD RequestHash VARBINARY(32) NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'transactions.Orders') AND name = N'UX_Orders_IdempotencyKey')
BEGIN
    CREATE UNIQUE INDEX UX_Orders_IdempotencyKey
        ON transactions.Orders(IdempotencyKey)
        WHERE IdempotencyKey IS NOT NULL;
END;

DECLARE @RequestedUserTable SYSNAME = N'$(UserTable)';
DECLARE @UserTable SYSNAME = CASE
    WHEN @RequestedUserTable = N'User' THEN N'User'
    WHEN @RequestedUserTable = N'One_User' THEN N'One_User'
    WHEN OBJECT_ID(N'dbo.[User]', N'U') IS NOT NULL AND OBJECT_ID(N'dbo.One_User', N'U') IS NULL THEN N'User'
    WHEN OBJECT_ID(N'dbo.One_User', N'U') IS NOT NULL AND OBJECT_ID(N'dbo.[User]', N'U') IS NULL THEN N'One_User'
END;
IF @RequestedUserTable = N'auto' AND OBJECT_ID(N'dbo.[User]', N'U') IS NOT NULL AND OBJECT_ID(N'dbo.One_User', N'U') IS NOT NULL
BEGIN
    THROW 51000, N'Both dbo.User and dbo.One_User exist. Set UserTable explicitly in create-all.sql.', 1;
END;
IF @UserTable IS NULL
BEGIN
    THROW 51000, N'Create or identify the user table before adding order foreign keys.', 1;
END;
IF OBJECT_ID(N'dbo.' + QUOTENAME(@UserTable), N'U') IS NULL
BEGIN
    THROW 51000, N'The selected user table does not exist.', 1;
END;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Orders_Users')
BEGIN
    DECLARE @OrderUserFkSql NVARCHAR(MAX) = N'ALTER TABLE transactions.Orders ADD CONSTRAINT FK_Orders_Users FOREIGN KEY (CustomerId) REFERENCES dbo.'
        + QUOTENAME(@UserTable) + N'(Id);';
    EXEC sys.sp_executesql @OrderUserFkSql;
END;
GO