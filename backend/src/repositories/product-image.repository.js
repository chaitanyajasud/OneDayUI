import sql from 'mssql/msnodesqlv8.js';
import { getDatabasePool, rollbackDatabaseTransaction } from '../config/database.js';

function mapImage(row) {
  return {
    productImageId: row.ProductImageId,
    productId: row.ProductId,
    imageUrl: row.ImageUrl,
    fileName: row.FileName,
    contentType: row.ContentType,
    isPrimary: Boolean(row.IsPrimary),
    displayOrder: row.DisplayOrder,
  };
}

export async function listProductImages(productId) {
  const pool = await getDatabasePool();
  const result = await pool.request().input('ProductId', sql.Int, productId)
    .query(`SELECT ProductImageId, ProductId, ImageUrl, FileName, ContentType, IsPrimary, DisplayOrder
      FROM dbo.ProductImages WHERE ProductId = @ProductId ORDER BY DisplayOrder, ProductImageId`);
  return result.recordset.map(mapImage);
}

export async function createProductImage(image) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const product = await new sql.Request(transaction).input('ProductId', sql.Int, image.productId)
      .query('SELECT ProductId FROM dbo.Products WITH (UPDLOCK, HOLDLOCK) WHERE ProductId = @ProductId');
    if (!product.recordset.length) {
      const error = new Error('Product not found.');
      error.statusCode = 404;
      throw error;
    }
    if (image.isPrimary) {
      await new sql.Request(transaction).input('ProductId', sql.Int, image.productId)
        .query('UPDATE dbo.ProductImages SET IsPrimary = 0 WHERE ProductId = @ProductId');
    }
    const result = await new sql.Request(transaction)
      .input('ProductId', sql.Int, image.productId)
      .input('ImageUrl', sql.NVarChar(2048), image.imageUrl)
      .input('FileName', sql.NVarChar(255), image.fileName)
      .input('ContentType', sql.NVarChar(100), image.contentType)
      .input('IsPrimary', sql.Bit, image.isPrimary)
      .input('DisplayOrder', sql.Int, image.displayOrder)
      .query(`INSERT INTO dbo.ProductImages (ProductId, ImageUrl, FileName, ContentType, IsPrimary, DisplayOrder)
        OUTPUT INSERTED.ProductImageId, INSERTED.ProductId, INSERTED.ImageUrl, INSERTED.FileName,
          INSERTED.ContentType, INSERTED.IsPrimary, INSERTED.DisplayOrder
        VALUES (@ProductId, @ImageUrl, @FileName, @ContentType, @IsPrimary, @DisplayOrder)`);
    await transaction.commit();
    return mapImage(result.recordset[0]);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function updateProductImage(imageId, updates) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const currentResult = await new sql.Request(transaction).input('ProductImageId', sql.Int, imageId)
      .query(`SELECT ProductImageId, ProductId, ImageUrl, FileName, ContentType, IsPrimary, DisplayOrder
        FROM dbo.ProductImages WITH (UPDLOCK, HOLDLOCK) WHERE ProductImageId = @ProductImageId`);
    const current = currentResult.recordset[0];
    if (!current) {
      await transaction.commit();
      return null;
    }
    const productId = updates.productId ?? current.ProductId;
    if (productId !== current.ProductId) {
      const error = new Error('An image cannot be reassigned to another product.');
      error.statusCode = 400;
      throw error;
    }
    const isPrimary = updates.isPrimary ?? Boolean(current.IsPrimary);
    const displayOrder = updates.displayOrder ?? current.DisplayOrder;
    if (isPrimary) {
      await new sql.Request(transaction)
        .input('ProductId', sql.Int, current.ProductId)
        .query('UPDATE dbo.ProductImages SET IsPrimary = 0 WHERE ProductId = @ProductId');
    }
    const result = await new sql.Request(transaction)
      .input('ProductImageId', sql.Int, imageId)
      .input('ImageUrl', sql.NVarChar(2048), updates.imageUrl ?? current.ImageUrl)
      .input('FileName', sql.NVarChar(255), updates.fileName ?? current.FileName)
      .input('ContentType', sql.NVarChar(100), updates.contentType ?? current.ContentType)
      .input('IsPrimary', sql.Bit, isPrimary)
      .input('DisplayOrder', sql.Int, displayOrder)
      .query(`UPDATE dbo.ProductImages SET ImageUrl = @ImageUrl, FileName = @FileName,
          ContentType = @ContentType, IsPrimary = @IsPrimary, DisplayOrder = @DisplayOrder
        OUTPUT INSERTED.ProductImageId, INSERTED.ProductId, INSERTED.ImageUrl, INSERTED.FileName,
          INSERTED.ContentType, INSERTED.IsPrimary, INSERTED.DisplayOrder
        WHERE ProductImageId = @ProductImageId`);
    await transaction.commit();
    return { ...mapImage(result.recordset[0]), previousImageUrl: current.ImageUrl };
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function deleteProductImage(imageId) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await new sql.Request(transaction).input('ProductImageId', sql.Int, imageId)
      .query(`DELETE FROM dbo.ProductImages OUTPUT DELETED.ProductId, DELETED.ImageUrl, DELETED.IsPrimary
        WHERE ProductImageId = @ProductImageId`);
    const deleted = result.recordset[0];
    if (deleted?.IsPrimary) {
      const replacement = await new sql.Request(transaction).input('ProductId', sql.Int, deleted.ProductId)
        .query(`SELECT TOP (1) ProductImageId FROM dbo.ProductImages
          WHERE ProductId = @ProductId ORDER BY DisplayOrder, ProductImageId`);
      if (replacement.recordset.length) {
        await new sql.Request(transaction).input('ProductImageId', sql.Int, replacement.recordset[0].ProductImageId)
          .query('UPDATE dbo.ProductImages SET IsPrimary = 1 WHERE ProductImageId = @ProductImageId');
      }
    }
    await transaction.commit();
    return deleted?.ImageUrl ?? null;
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}