import { apiRequest, requireArrayResponse, resolveApiUrl } from './apiClient.js';

const ROUTE = '/products';
const CATEGORY_ROUTE = '/categories';

function valueOf(source, ...keys) {
  for (const key of keys) {
    if (source?.[key] !== undefined && source?.[key] !== null) return source[key];
  }
  return undefined;
}

export function normalizeProduct(source) {
  const images = valueOf(source, 'images', 'Images') ?? [];
  const primaryImage = images.find((image) => valueOf(image, 'isPrimary', 'IsPrimary')) ?? images[0];
  const categoryName = valueOf(source, 'categoryName', 'CategoryName') ?? '';
  const inventory = Number(valueOf(source, 'inventory', 'Inventory') ?? 0);

  return {
    id: String(valueOf(source, 'productId', 'ProductId', 'id', 'Id') ?? ''),
    name: valueOf(source, 'name', 'Name') ?? '',
    description: valueOf(source, 'description', 'Description') ?? '',
    price: Number(valueOf(source, 'price', 'Price') ?? 0),
    categoryId: Number(valueOf(source, 'categoryId', 'CategoryId') ?? 0),
    category: categoryName,
    inventory,
    imageUrl: resolveApiUrl(valueOf(primaryImage, 'imageUrl', 'ImageUrl') ?? ''),
    images: images.map((image) => ({
      id: valueOf(image, 'productImageId', 'ProductImageId', 'id', 'Id'),
      url: resolveApiUrl(valueOf(image, 'imageUrl', 'ImageUrl') ?? ''),
      contentType: valueOf(image, 'contentType', 'ContentType') ?? '',
      isPrimary: Boolean(valueOf(image, 'isPrimary', 'IsPrimary')),
      displayOrder: Number(valueOf(image, 'displayOrder', 'DisplayOrder') ?? 0),
    })),
    unit: valueOf(source, 'unit', 'Unit') ?? '1 item',
    tag: valueOf(source, 'tag', 'Tag') ?? (inventory > 0 ? 'In stock' : 'Out of stock'),
  };
}

export function normalizeCategory(source) {
  const name = valueOf(source, 'name', 'Name', 'categoryName', 'CategoryName') ?? '';
  return {
    id: String(valueOf(source, 'categoryId', 'CategoryId', 'id', 'Id') ?? name),
    name,
    description: valueOf(source, 'description', 'Description') ?? '',
    imageUrl: resolveApiUrl(valueOf(source, 'imageUrl', 'ImageUrl') ?? ''),
    count: 0,
  };
}

export function toProductDto(product) {
  return {
    Name: product.name,
    Description: product.description,
    Price: Number(product.price),
    CategoryId: Number(product.categoryId),
    Inventory: Number(product.inventory),
  };
}

export async function listProducts({
  search = '',
  categoryId,
  categoryName,
  page = 1,
  pageSize = 50,
  ...requestOptions
} = {}) {
  const params = new URLSearchParams({ search, page, pageSize });
  if (categoryId !== undefined) params.set('categoryId', categoryId);
  if (categoryName !== undefined) params.set('categoryName', categoryName);
  const result = await apiRequest(`${ROUTE}?${params}`, requestOptions);
  const rows = requireArrayResponse(result, 'products');
  return rows.map(normalizeProduct);
}

export async function getProduct(id, options = {}) {
  return normalizeProduct(await apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, options));
}

export async function createProduct(product, options = {}) {
  const result = await apiRequest(`${ROUTE}/Create`, {
    ...options,
    method: 'POST',
    body: toProductDto(product),
  });
  return result ? normalizeProduct(result) : null;
}

export async function updateProduct(id, product, options = {}) {
  const result = await apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, {
    ...options,
    method: 'PUT',
    body: toProductDto(product),
  });
  return result ? normalizeProduct(result) : null;
}

export function deleteProduct(id, options = {}) {
  return apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, {
    ...options,
    method: 'DELETE',
  });
}

export async function createCategory(category, options = {}) {
  const result = await apiRequest(CATEGORY_ROUTE, {
    ...options,
    method: 'POST',
    body: {
      Name: category.name,
      Description: category.description,
    },
  });
  return result ? normalizeCategory(result) : null;
}

export async function updateCategory(id, category, options = {}) {
  const result = await apiRequest(`${CATEGORY_ROUTE}/${encodeURIComponent(id)}`, {
    ...options,
    method: 'PUT',
    body: { Name: category.name, Description: category.description },
  });
  return result ? normalizeCategory(result) : null;
}

export function deleteCategory(id, options = {}) {
  return apiRequest(`${CATEGORY_ROUTE}/${encodeURIComponent(id)}`, {
    ...options,
    method: 'DELETE',
  });
}

export async function getCategory(id, options = {}) {
  const result = await apiRequest(`${CATEGORY_ROUTE}/${encodeURIComponent(id)}`, options);
  return result ? normalizeCategory(result) : null;
}

export function uploadCategoryImage(id, file, options = {}) {
  const body = new FormData();
  body.set('Image', file);
  return apiRequest(`/categories/${encodeURIComponent(id)}/image`, {
    ...options,
    method: 'POST',
    body,
  });
}

export async function listCategories(options = {}) {
  const result = await apiRequest(CATEGORY_ROUTE, options);
  const rows = requireArrayResponse(result, 'categories');
  const categoriesByName = new Map();
  for (const row of rows) {
    const category = normalizeCategory(row);
    category.name = category.name.trim();
    const key = category.name.toLowerCase() || `id:${category.id}`;
    if (!categoriesByName.has(key)) categoriesByName.set(key, category);
  }
  return [...categoriesByName.values()];
}

export function categoriesFromProducts(products, sourceCategories = []) {
  const categories = new Map();
  for (const category of sourceCategories) {
    const normalized = normalizeCategory(category);
    const key = normalized.name ? `name:${normalized.name.toLowerCase()}` : `id:${normalized.id}`;
    categories.set(key, normalized);
  }

  for (const product of products) {
    if (product.categoryId || product.category) {
      const key = product.category
        ? `name:${product.category.toLowerCase()}`
        : `id:${product.categoryId}`;
      if (!categories.has(key)) {
        categories.set(key, {
          id: product.categoryId || key,
          name: product.category,
          count: 0,
        });
      }
      categories.get(key).count += 1;
    }
  }
  return [...categories.values()];
}
