IF OBJECT_ID(N'transactions.CustomerLedgerEntries', N'U') IS NULL
BEGIN
    CREATE TABLE transactions.CustomerLedgerEntries (
        LedgerEntryId UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_CustomerLedgerEntries_Id DEFAULT (NEWSEQUENTIALID()),
        CustomerId INT NOT NULL,
        OrderId UNIQUEIDENTIFIER NULL,
        PaymentId UNIQUEIDENTIFIER NULL,
        EntryType INT NOT NULL,
        Debit DECIMAL(18,2) NOT NULL CONSTRAINT DF_CustomerLedgerEntries_Debit DEFAULT (0),
        Credit DECIMAL(18,2) NOT NULL CONSTRAINT DF_CustomerLedgerEntries_Credit DEFAULT (0),
        Description NVARCHAR(300) NULL,
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_CustomerLedgerEntries_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CreatedByUserId INT NULL,
        CONSTRAINT PK_CustomerLedgerEntries PRIMARY KEY (LedgerEntryId),
        CONSTRAINT CK_CustomerLedgerEntries_Amounts CHECK (Debit >= 0 AND Credit >= 0 AND (Debit = 0 OR Credit = 0)),
        CONSTRAINT FK_CLE_Orders FOREIGN KEY (OrderId) REFERENCES transactions.Orders(OrderId),
        CONSTRAINT FK_CLE_Payments FOREIGN KEY (PaymentId) REFERENCES transactions.Payments(PaymentId)
    );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'transactions.CustomerLedgerEntries') AND name = N'IX_CLE_CustomerId')
BEGIN
    CREATE INDEX IX_CLE_CustomerId ON transactions.CustomerLedgerEntries(CustomerId);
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
    THROW 51000, N'Create or identify the user table before adding ledger foreign keys.', 1;
END;
IF OBJECT_ID(N'dbo.' + QUOTENAME(@UserTable), N'U') IS NULL
BEGIN
    THROW 51000, N'The selected user table does not exist.', 1;
END;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_CLE_Users')
BEGIN
    DECLARE @LedgerUserFkSql NVARCHAR(MAX) = N'ALTER TABLE transactions.CustomerLedgerEntries ADD CONSTRAINT FK_CLE_Users FOREIGN KEY (CustomerId) REFERENCES dbo.'
        + QUOTENAME(@UserTable) + N'(Id);';
    EXEC sys.sp_executesql @LedgerUserFkSql;
END;
GO