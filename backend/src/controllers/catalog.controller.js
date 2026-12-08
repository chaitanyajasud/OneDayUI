import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  findCategory,
  findInventory,
  findProduct,
  listCategories,
  listInventory,
  listProducts,
  updateCategory,
  updateInventory,
  updateProduct,
} from '../repositories/catalog.repository.js';
import { getCategoryImageUrl, removeCategoryImage } from '../services/category-image.service.js';

function sendSuccess(response, data, message, status = 200) {
  response.status(status).json({ success: true, message, data });
}

function notFound(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

async function withCategoryImage(category) {
  return { ...category, imageUrl: await getCategoryImageUrl(category.categoryId) };
}

export async function getProducts(request, response, next) {
  try {
    const result = await listProducts(request.validated.query);
    sendSuccess(response, { ...result, page: request.validated.query.page, pageSize: request.validated.query.pageSize }, 'Products retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getProduct(request, response, next) {
  try {
    const product = await findProduct(request.validated.params.id);
    if (!product) throw notFound('Product not found.');
    sendSuccess(response, product, 'Product retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function postProduct(request, response, next) {
  try {
    sendSuccess(response, await createProduct(request.validated.body), 'Product created successfully.', 201);
  } catch (error) {
    next(error);
  }
}

export async function putProduct(request, response, next) {
  try {
    const product = await updateProduct(request.validated.params.id, request.validated.body);
    if (!product) throw notFound('Product not found.');
    sendSuccess(response, product, 'Product updated successfully.');
  } catch (error) {
    next(error);
  }
}

export async function removeProduct(request, response, next) {
  try {
    if (!(await deleteProduct(request.validated.params.id))) throw notFound('Product not found.');
    sendSuccess(response, null, 'Product deleted successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getCategories(_request, response, next) {
  try {
    const categories = await listCategories();
    sendSuccess(response, await Promise.all(categories.map(withCategoryImage)), 'Categories retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getCategory(request, response, next) {
  try {
    const category = await findCategory(request.validated.params.id);
    if (!category) throw notFound('Category not found.');
    sendSuccess(response, await withCategoryImage(category), 'Category retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function postCategory(request, response, next) {
  try {
    sendSuccess(response, await createCategory(request.validated.body), 'Category created successfully.', 201);
  } catch (error) {
    next(error);
  }
}

export async function putCategory(request, response, next) {
  try {
    const category = await updateCategory(request.validated.params.id, request.validated.body);
    if (!category) throw notFound('Category not found.');
    sendSuccess(response, await withCategoryImage(category), 'Category updated successfully.');
  } catch (error) {
    next(error);
  }
}

export async function removeCategory(request, response, next) {
  try {
    const result = await deleteCategory(request.validated.params.id);
    if (!result.found) throw notFound('Category not found.');
    if (result.conflict) {
      const error = new Error('Category is referenced by products and cannot be deleted.');
      error.statusCode = 409;
      throw error;
    }
    await removeCategoryImage(request.validated.params.id);
    sendSuccess(response, null, 'Category deleted successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getInventory(_request, response, next) {
  try {
    sendSuccess(response, await listInventory(), 'Inventory retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function putInventory(request, response, next) {
  try {
    const inventory = await updateInventory(request.validated.params.productId, request.validated.body);
    if (!inventory) throw notFound('Product not found.');
    sendSuccess(response, inventory, 'Inventory updated successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getInventoryByProduct(request, response, next) {
  try {
    const inventory = await findInventory(request.validated.params.productId);
    if (!inventory) throw notFound('Inventory record not found.');
    sendSuccess(response, inventory, 'Inventory retrieved successfully.');
  } catch (error) {
    next(error);
  }
}