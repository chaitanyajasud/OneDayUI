SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
GO

IF OBJECT_ID(N'dbo.ProductImages', N'U') IS NULL
BEGIN
    IF OBJECT_ID(N'dbo.ProductImage', N'U') IS NOT NULL
    BEGIN
        THROW 51000, N'dbo.ProductImage exists. Review its mapping before creating dbo.ProductImages.', 1;
    END;

    CREATE TABLE dbo.ProductImages (
        ProductImageId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ProductImages PRIMARY KEY,
        ProductId INT NOT NULL,
        ImageUrl NVARCHAR(2048) NOT NULL,
        FileName NVARCHAR(255) NULL,
        ContentType NVARCHAR(100) NULL,
        IsPrimary BIT NOT NULL CONSTRAINT DF_ProductImages_IsPrimary DEFAULT (0),
        DisplayOrder INT NOT NULL CONSTRAINT DF_ProductImages_DisplayOrder DEFAULT (0),
        CONSTRAINT CK_ProductImages_DisplayOrder CHECK (DisplayOrder >= 0),
        CONSTRAINT FK_ProductImages_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId) ON DELETE CASCADE
    );

    CREATE UNIQUE INDEX UX_ProductImages_Primary
        ON dbo.ProductImages(ProductId)
        WHERE IsPrimary = 1;
END;
    GO