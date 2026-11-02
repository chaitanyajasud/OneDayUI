IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = N'transactions')
BEGIN
    EXEC(N'CREATE SCHEMA transactions');
END;
GO