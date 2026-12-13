import sql from 'mssql/msnodesqlv8.js';
import { getDatabasePool, rollbackDatabaseTransaction } from '../config/database.js';

const productColumns = `
  p.ProductId, p.Name, p.Description, p.Price, p.CategoryId, c.Name AS CategoryName,
  COALESCE(i.Quantity, 0) AS Inventory,
  COALESCE((SELECT pi.ProductImageId, pi.ProductId, pi.ImageUrl, pi.FileName, pi.ContentType,
      pi.IsPrimary, pi.DisplayOrder
    FROM dbo.ProductImages AS pi
    WHERE pi.ProductId = p.ProductId
    ORDER BY pi.DisplayOrder, pi.ProductImageId
    FOR JSON PATH), '[]') AS ImagesJson`;

function mapProduct(row) {
  return {
    productId: row.ProductId,
    name: row.Name,
    description: row.Description ?? '',
    price: Number(row.Price),
    categoryId: row.CategoryId,
    categoryName: row.CategoryName,
    inventory: Number(row.Inventory),
    images: JSON.parse(row.ImagesJson ?? '[]'),
  };
}

function categoryExistsError() {
  const error = new Error('Category not found.');
  error.statusCode = 400;
  return error;
}

export async function listProducts(filters) {
  const pool = await getDatabasePool();
  const request = pool.request()
    .input('Search', sql.NVarChar(100), filters.search ? `%${filters.search}%` : null)
    .input('CategoryId', sql.Int, filters.categoryId ?? null)
    .input('CategoryName', sql.NVarChar(150), filters.categoryName ?? null)
    .input('MinPrice', sql.Decimal(18, 2), filters.minPrice ?? null)
    .input('MaxPrice', sql.Decimal(18, 2), filters.maxPrice ?? null)
    .input('Offset', sql.Int, (filters.page - 1) * filters.pageSize)
    .input('PageSize', sql.Int, filters.pageSize);
  const predicate = `(@Search IS NULL OR p.Name LIKE @Search OR p.Description LIKE @Search)
    AND (@CategoryId IS NULL OR p.CategoryId = @CategoryId)
    AND (@CategoryName IS NULL OR LOWER(LTRIM(RTRIM(c.Name))) = LOWER(@CategoryName))
    AND (@MinPrice IS NULL OR p.Price >= @MinPrice)
    AND (@MaxPrice IS NULL OR p.Price <= @MaxPrice)`;
  const result = await request.query(`
    SELECT ${productColumns} FROM dbo.Products AS p
    INNER JOIN dbo.Categories AS c ON c.Id = p.CategoryId
    LEFT JOIN dbo.Inventories AS i ON i.ProductId = p.ProductId
    WHERE ${predicate}
    ORDER BY p.ProductId DESC OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
    SELECT COUNT_BIG(1) AS Total FROM dbo.Products AS p
    INNER JOIN dbo.Categories AS c ON c.Id = p.CategoryId
    WHERE ${predicate};
  `);
  return {
    items: result.recordsets[0].map(mapProduct),
    total: Number(result.recordsets[1][0].Total),
  };
}

export async function findProduct(id) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('ProductId', sql.Int, id)
    .query(`SELECT ${productColumns} FROM dbo.Products AS p
      INNER JOIN dbo.Categories AS c ON c.Id = p.CategoryId
      LEFT JOIN dbo.Inventories AS i ON i.ProductId = p.ProductId
      WHERE p.ProductId = @ProductId`);
  return result.recordset[0] ? mapProduct(result.recordset[0]) : null;
}

export async function createProduct(product) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const category = await new sql.Request(transaction)
      .input('CategoryId', sql.Int, product.categoryId)
      .query('SELECT Id FROM dbo.Categories WITH (UPDLOCK, HOLDLOCK) WHERE Id = @CategoryId');
    if (!category.recordset.length) throw categoryExistsError();

    const inserted = await new sql.Request(transaction)
      .input('Name', sql.NVarChar(200), product.name)
      .input('Description', sql.NVarChar(sql.MAX), product.description ?? '')
      .input('Price', sql.Decimal(18, 2), product.price)
      .input('CategoryId', sql.Int, product.categoryId)
      .query(`INSERT INTO dbo.Products (Name, Description, Price, CategoryId)
        OUTPUT INSERTED.ProductId VALUES (@Name, @Description, @Price, @CategoryId)`);
    const productId = inserted.recordset[0].ProductId;

    await new sql.Request(transaction)
      .input('ProductId', sql.Int, productId)
      .input('Quantity', sql.Int, product.inventory)
      .query('INSERT INTO dbo.Inventories (Id, ProductId, Quantity) VALUES (NEWID(), @ProductId, @Quantity)');
    await transaction.commit();
    return findProduct(productId);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function updateProduct(id, updates) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  const fields = { name: ['Name', sql.NVarChar(200)], description: ['Description', sql.NVarChar(sql.MAX)], price: ['Price', sql.Decimal(18, 2)], categoryId: ['CategoryId', sql.Int] };
  const assignments = [];
  try {
    const request = new sql.Request(transaction).input('ProductId', sql.Int, id);
    for (const [key, [column, type]] of Object.entries(fields)) {
      if (updates[key] === undefined) continue;
      assignments.push(`[${column}] = @${column}`);
      request.input(column, type, key === 'description' ? updates[key] ?? '' : updates[key]);
    }
    if (updates.categoryId !== undefined) {
      const category = await new sql.Request(transaction).input('CategoryId', sql.Int, updates.categoryId)
        .query('SELECT Id FROM dbo.Categories WITH (UPDLOCK, HOLDLOCK) WHERE Id = @CategoryId');
      if (!category.recordset.length) throw categoryExistsError();
    }
    if (assignments.length) {
      const result = await request.query(`UPDATE dbo.Products SET ${assignments.join(', ')}
        OUTPUT INSERTED.ProductId WHERE ProductId = @ProductId`);
      if (!result.recordset.length) {
        await transaction.rollback();
        return null;
      }
    }
    if (updates.inventory !== undefined) {
      const inventory = await new sql.Request(transaction)
        .input('ProductId', sql.Int, id)
        .input('Quantity', sql.Int, updates.inventory)
        .query(`UPDATE dbo.Inventories SET Quantity = @Quantity OUTPUT INSERTED.ProductId
          WHERE ProductId = @ProductId`);
      if (!inventory.recordset.length) {
        const error = new Error('Inventory record not found for product.');
        error.statusCode = 409;
        throw error;
      }
    }
    await transaction.commit();
    return findProduct(id);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function deleteProduct(id) {
  const pool = await getDatabasePool();
  const existing = await pool.request().input('ProductId', sql.Int, id)
    .query(`SELECT ProductId,
      CASE WHEN OBJECT_ID(N'transactions.OrderItems', N'U') IS NOT NULL AND EXISTS
        (SELECT 1 FROM transactions.OrderItems WHERE ProductId = @ProductId) THEN 1 ELSE 0 END AS HasOrderHistory
      FROM dbo.Products WHERE ProductId = @ProductId`);
  if (!existing.recordset.length) return false;
  if (existing.recordset[0].HasOrderHistory) {
    const error = new Error('Products in order history cannot be deleted.');
    error.statusCode = 409;
    throw error;
  }
  await pool.request().input('ProductId', sql.Int, id)
    .query('DELETE FROM dbo.Products WHERE ProductId = @ProductId');
  return true;
}

export async function listCategories() {
  const pool = await getDatabasePool();
  const result = await pool.request().query(`SELECT c.Id, c.Name, c.Description,
    COUNT(p.ProductId) AS ProductCount FROM dbo.Categories AS c
    LEFT JOIN dbo.Products AS p ON p.CategoryId = c.Id
    GROUP BY c.Id, c.Name, c.Description ORDER BY c.Name`);
  return result.recordset.map((row) => ({
    categoryId: row.Id,
    name: row.Name,
    description: row.Description ?? '',
    count: Number(row.ProductCount),
  }));
}

export async function findCategory(id) {
  const pool = await getDatabasePool();
  const result = await pool.request().input('Id', sql.Int, id)
    .query(`SELECT c.Id, c.Name, c.Description, COUNT(p.ProductId) AS ProductCount
      FROM dbo.Categories AS c LEFT JOIN dbo.Products AS p ON p.CategoryId = c.Id
      WHERE c.Id = @Id GROUP BY c.Id, c.Name, c.Description`);
  const row = result.recordset[0];
  return row ? { categoryId: row.Id, name: row.Name, description: row.Description ?? '', count: Number(row.ProductCount) } : null;
}

export async function createCategory(category) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('Name', sql.NVarChar(150), category.name)
    .input('Description', sql.NVarChar(4000), category.description ?? '')
    .query(`INSERT INTO dbo.Categories (Name, Description)
      OUTPUT INSERTED.Id AS CategoryId, INSERTED.Name, INSERTED.Description
      VALUES (@Name, @Description)`);
  const row = result.recordset[0];
  return { categoryId: row.CategoryId, name: row.Name, description: row.Description ?? '', count: 0 };
}

export async function updateCategory(id, updates) {
  const pool = await getDatabasePool();
  const request = pool.request().input('Id', sql.Int, id);
  const assignments = [];
  if (updates.name !== undefined) {
    assignments.push('Name = @Name');
    request.input('Name', sql.NVarChar(150), updates.name);
  }
  if (updates.description !== undefined) {
    assignments.push('Description = @Description');
    request.input('Description', sql.NVarChar(4000), updates.description ?? '');
  }
  const result = await request.query(`UPDATE dbo.Categories SET ${assignments.join(', ')} OUTPUT INSERTED.Id WHERE Id = @Id`);
  return result.recordset.length ? findCategory(id) : null;
}

export async function deleteCategory(id) {
  const pool = await getDatabasePool();
  const result = await pool.request().input('Id', sql.Int, id)
    .query(`SELECT c.Id,
      CASE WHEN EXISTS (SELECT 1 FROM dbo.Products WHERE CategoryId = @Id) THEN 1 ELSE 0 END AS IsReferenced
      FROM dbo.Categories AS c WHERE c.Id = @Id`);
  if (!result.recordset.length) return { found: false };
  if (result.recordset[0].IsReferenced) return { found: true, conflict: true };
  await pool.request().input('Id', sql.Int, id).query('DELETE FROM dbo.Categories WHERE Id = @Id');
  return { found: true, conflict: false };
}

export async function listInventory() {
  const pool = await getDatabasePool();
  const result = await pool.request().query(`SELECT i.Id, i.ProductId, i.Quantity, p.Name AS ProductName
    FROM dbo.Inventories AS i INNER JOIN dbo.Products AS p ON p.ProductId = i.ProductId ORDER BY p.Name`);
  return result.recordset.map((row) => ({ id: row.Id, productId: row.ProductId, productName: row.ProductName, quantity: row.Quantity }));
}

export async function findInventory(productId) {
  const pool = await getDatabasePool();
  const result = await pool.request().input('ProductId', sql.Int, productId)
    .query(`SELECT i.Id, i.ProductId, i.Quantity, p.Name AS ProductName
      FROM dbo.Inventories AS i INNER JOIN dbo.Products AS p ON p.ProductId = i.ProductId
      WHERE i.ProductId = @ProductId`);
  const row = result.recordset[0];
  return row ? { id: row.Id, productId: row.ProductId, productName: row.ProductName, quantity: row.Quantity } : null;
}

export async function updateInventory(productId, change) {
  const pool = await getDatabasePool();
  const expression = change.quantity === undefined ? 'Quantity + @Delta' : '@Quantity';
  const request = pool.request().input('ProductId', sql.Int, productId);
  if (change.quantity !== undefined) request.input('Quantity', sql.Int, change.quantity);
  else request.input('Delta', sql.Int, change.delta);
  const result = await request.query(`UPDATE dbo.Inventories WITH (UPDLOCK, ROWLOCK)
    SET Quantity = ${expression}
    OUTPUT INSERTED.Id, INSERTED.ProductId, INSERTED.Quantity
    WHERE ProductId = @ProductId AND (${change.quantity === undefined ? 'Quantity + @Delta >= 0' : '@Quantity >= 0'})`);
  if (result.recordset.length) return result.recordset[0];

  const exists = await pool.request().input('ProductId', sql.Int, productId)
    .query('SELECT ProductId FROM dbo.Products WHERE ProductId = @ProductId');
  if (!exists.recordset.length) return null;
  const error = new Error('Inventory update would make stock negative.');
  error.statusCode = 409;
  throw error;
}