IF OBJECT_ID(N'transactions.ShopLedgerEntries', N'U') IS NULL
BEGIN
    CREATE TABLE transactions.ShopLedgerEntries (
        ShopLedgerEntryId UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_ShopLedgerEntries_Id DEFAULT (NEWSEQUENTIALID()),
        OrderId UNIQUEIDENTIFIER NULL,
        PaymentId UNIQUEIDENTIFIER NULL,
        EntryType INT NOT NULL,
        PaymentMethod INT NULL,
        Direction INT NOT NULL,
        Amount DECIMAL(18,2) NOT NULL,
        Description NVARCHAR(300) NULL,
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_ShopLedgerEntries_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_ShopLedgerEntries PRIMARY KEY (ShopLedgerEntryId),
        CONSTRAINT CK_ShopLedgerEntries_Amount CHECK (Amount > 0),
        CONSTRAINT FK_SLE_Payments FOREIGN KEY (PaymentId) REFERENCES transactions.Payments(PaymentId),
        CONSTRAINT FK_SLE_Orders FOREIGN KEY (OrderId) REFERENCES transactions.Orders(OrderId)
    );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'transactions.ShopLedgerEntries') AND name = N'IX_SLE_PaymentId')
BEGIN
    CREATE INDEX IX_SLE_PaymentId ON transactions.ShopLedgerEntries(PaymentId);
END;
GO