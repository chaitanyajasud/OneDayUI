SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
GO

IF OBJECT_ID(N'transactions.Payments', N'U') IS NULL
BEGIN
    CREATE TABLE transactions.Payments (
        PaymentId UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Payments_PaymentId DEFAULT (NEWSEQUENTIALID()),
        OrderId UNIQUEIDENTIFIER NULL,
        CustomerId INT NULL,
        Amount DECIMAL(18,2) NOT NULL,
        PaymentMethod INT NOT NULL,
        PaymentStatus INT NOT NULL,
        ReferenceNumber NVARCHAR(150) NULL,
        GatewayOrderId NVARCHAR(150) NULL,
        PaidAt DATETIME2 NULL,
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Payments_CreatedAt DEFAULT (SYSUTCDATETIME()),
        IdempotencyKey NVARCHAR(150) NULL,
        RequestHash VARBINARY(32) NULL,
        CONSTRAINT PK_Payments PRIMARY KEY (PaymentId),
        CONSTRAINT CK_Payments_Amount CHECK (Amount > 0),
        CONSTRAINT FK_Payments_Orders FOREIGN KEY (OrderId) REFERENCES transactions.Orders(OrderId)
    );
END;

IF COL_LENGTH(N'transactions.Payments', N'RequestHash') IS NULL
BEGIN
    ALTER TABLE transactions.Payments ADD RequestHash VARBINARY(32) NULL;
END;

IF COL_LENGTH(N'transactions.Payments', N'GatewayOrderId') IS NULL
BEGIN
    ALTER TABLE transactions.Payments ADD GatewayOrderId NVARCHAR(150) NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'transactions.Payments') AND name = N'IX_Payments_CustomerId')
BEGIN
    CREATE INDEX IX_Payments_CustomerId ON transactions.Payments(CustomerId);
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'transactions.Payments') AND name = N'UQ_Payments_IdempotencyKey')
BEGIN
    CREATE UNIQUE INDEX UQ_Payments_IdempotencyKey
        ON transactions.Payments(IdempotencyKey)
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
    THROW 51000, N'Create or identify the user table before adding payment foreign keys.', 1;
END;
IF OBJECT_ID(N'dbo.' + QUOTENAME(@UserTable), N'U') IS NULL
BEGIN
    THROW 51000, N'The selected user table does not exist.', 1;
END;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Payments_Users')
BEGIN
    DECLARE @PaymentUserFkSql NVARCHAR(MAX) = N'ALTER TABLE transactions.Payments ADD CONSTRAINT FK_Payments_Users FOREIGN KEY (CustomerId) REFERENCES dbo.'
        + QUOTENAME(@UserTable) + N'(Id);';
    EXEC sys.sp_executesql @PaymentUserFkSql;
END;
GO