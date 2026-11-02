IF OBJECT_ID(N'dbo.Categories', N'U') IS NULL
BEGIN
    IF OBJECT_ID(N'dbo.Category', N'U') IS NOT NULL
    BEGIN
        THROW 51000, N'dbo.Category exists. Review its mapping before creating dbo.Categories.', 1;
    END;

    CREATE TABLE dbo.Categories (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Categories PRIMARY KEY,
        Name NVARCHAR(150) NOT NULL,
        Description NVARCHAR(MAX) NULL
    );
END;
GO