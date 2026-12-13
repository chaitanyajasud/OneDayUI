IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    IF OBJECT_ID(N'dbo.Product', N'U') IS NOT NULL
    BEGIN
        THROW 51000, N'dbo.Product exists. Review its mapping before creating dbo.Products.', 1;
    END;

    CREATE TABLE dbo.Products (
        ProductId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Products PRIMARY KEY,
        Name NVARCHAR(200) NOT NULL,
        Description NVARCHAR(MAX) NULL,
        Price DECIMAL(18,2) NOT NULL,
        CategoryId INT NOT NULL,
        CONSTRAINT CK_Products_Price CHECK (Price >= 0),
        CONSTRAINT FK_Products_Categories FOREIGN KEY (CategoryId) REFERENCES dbo.Categories(Id)
    );
END;
GO