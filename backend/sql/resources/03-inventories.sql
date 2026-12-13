IF OBJECT_ID(N'dbo.Inventories', N'U') IS NULL
BEGIN
    IF OBJECT_ID(N'dbo.Inventory', N'U') IS NOT NULL
    BEGIN
        THROW 51000, N'dbo.Inventory exists. Review its mapping before creating dbo.Inventories.', 1;
    END;

    CREATE TABLE dbo.Inventories (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Inventories_Id DEFAULT (NEWSEQUENTIALID()),
        ProductId INT NOT NULL,
        Quantity INT NOT NULL CONSTRAINT DF_Inventories_Quantity DEFAULT (0),
        CONSTRAINT PK_Inventories PRIMARY KEY (Id),
        CONSTRAINT UQ_Inventories_ProductId UNIQUE (ProductId),
        CONSTRAINT CK_Inventories_Quantity CHECK (Quantity >= 0),
        CONSTRAINT FK_Inventories_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId) ON DELETE CASCADE
    );
END;
GO