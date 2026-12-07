DECLARE @RequestedUserTable SYSNAME = N'$(UserTable)';
IF @RequestedUserTable NOT IN (N'auto', N'User', N'One_User')
BEGIN
    THROW 51000, N'UserTable must be auto, User, or One_User.', 1;
END;

DECLARE @HasUser BIT = CASE WHEN OBJECT_ID(N'dbo.[User]', N'U') IS NULL THEN 0 ELSE 1 END;
DECLARE @HasOneUser BIT = CASE WHEN OBJECT_ID(N'dbo.One_User', N'U') IS NULL THEN 0 ELSE 1 END;
IF @RequestedUserTable = N'auto' AND @HasUser = 1 AND @HasOneUser = 1
BEGIN
    THROW 51000, N'Both dbo.User and dbo.One_User exist. Set UserTable explicitly in create-all.sql.', 1;
END;

DECLARE @UserTable SYSNAME = CASE
    WHEN @RequestedUserTable = N'User' THEN N'User'
    WHEN @RequestedUserTable = N'One_User' THEN N'One_User'
    WHEN @HasUser = 1 THEN N'User'
    WHEN @HasOneUser = 1 THEN N'One_User'
    ELSE N'User'
END;

IF OBJECT_ID(N'dbo.' + QUOTENAME(@UserTable), N'U') IS NULL
BEGIN
    IF (@UserTable = N'User' AND @HasOneUser = 1) OR (@UserTable = N'One_User' AND @HasUser = 1)
    BEGIN
        THROW 51000, N'The explicitly selected user table does not exist; refusing to create a duplicate.', 1;
    END;
    DECLARE @CreateUserSql NVARCHAR(MAX) = N'CREATE TABLE dbo.' + QUOTENAME(@UserTable) + N' (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_User PRIMARY KEY,
        FirstName NVARCHAR(100) NOT NULL,
        LastName NVARCHAR(100) NOT NULL,
        Email NVARCHAR(256) NOT NULL,
        PhoneNumber NVARCHAR(32) NULL,
        LoginName NVARCHAR(100) NOT NULL,
        [Password] NVARCHAR(255) NOT NULL,
        [Role] INT NOT NULL,
        [Status] INT NOT NULL CONSTRAINT DF_User_Status DEFAULT (1)
    );';
    EXEC sys.sp_executesql @CreateUserSql;
END;

IF @UserTable IS NULL
BEGIN
    THROW 51000, N'No supported user table is available.', 1;
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.columns AS c
    JOIN sys.types AS t ON t.user_type_id = c.user_type_id
    WHERE c.object_id = OBJECT_ID(N'dbo.' + QUOTENAME(@UserTable))
    AND c.name = N'Id'
      AND t.name = N'int'
)
BEGIN
    THROW 51000, N'The selected user table must contain an int Id column.', 1;
END;

IF COL_LENGTH(N'dbo.' + QUOTENAME(@UserTable), N'LoginName') IS NOT NULL
   AND NOT EXISTS (
       SELECT 1
       FROM sys.indexes AS i
       WHERE i.object_id = OBJECT_ID(N'dbo.' + QUOTENAME(@UserTable))
         AND i.is_unique = 1
         AND i.is_disabled = 0
         AND i.is_hypothetical = 0
         AND i.has_filter = 0
         AND (
             SELECT COUNT(*)
             FROM sys.index_columns AS ic
             WHERE ic.object_id = i.object_id
               AND ic.index_id = i.index_id
               AND ic.key_ordinal > 0
         ) = 1
         AND EXISTS (
             SELECT 1
             FROM sys.index_columns AS ic
             JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
             WHERE ic.object_id = i.object_id
               AND ic.index_id = i.index_id
               AND ic.key_ordinal = 1
               AND c.name = N'LoginName'
         )
   )
BEGIN
    DECLARE @LoginIndexSql NVARCHAR(MAX) = N'CREATE UNIQUE INDEX UX_User_LoginName ON dbo.'
        + QUOTENAME(@UserTable) + N'(LoginName);';
    EXEC sys.sp_executesql @LoginIndexSql;
END;
GO