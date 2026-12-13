IF OBJECT_ID(N'transactions.OrderItems', N'U') IS NULL
BEGIN
    CREATE TABLE transactions.OrderItems (
        OrderItemId UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_OrderItems_OrderItemId DEFAULT (NEWSEQUENTIALID()),
        OrderId UNIQUEIDENTIFIER NOT NULL,
        ProductId INT NOT NULL,
        ProductName NVARCHAR(200) NOT NULL,
        UnitPrice DECIMAL(18,2) NOT NULL,
        Quantity INT NOT NULL,
        LineTotal DECIMAL(18,2) NOT NULL,
        CONSTRAINT PK_OrderItems PRIMARY KEY (OrderItemId),
        CONSTRAINT CK_OrderItems_UnitPrice CHECK (UnitPrice >= 0),
        CONSTRAINT CK_OrderItems_Quantity CHECK (Quantity > 0),
        CONSTRAINT CK_OrderItems_LineTotal CHECK (LineTotal >= 0),
        CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES transactions.Orders(OrderId),
        CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId)
    );
END;
GO