import { apiRequest, resolveApiUrl } from './apiClient.js';

const ROUTE = '/product-images';

export async function listProductImages(productId, options = {}) {
  const result = await apiRequest(`${ROUTE}/product/${encodeURIComponent(productId)}`, options);
  const images = Array.isArray(result) ? result : result?.items ?? result?.Items ?? [];
  return images.map((image) => ({
    id: image.productImageId ?? image.ProductImageId ?? image.id ?? image.Id,
    url: resolveApiUrl(image.imageUrl ?? image.ImageUrl ?? ''),
    contentType: image.contentType ?? image.ContentType ?? '',
    isPrimary: Boolean(image.isPrimary ?? image.IsPrimary),
    displayOrder: Number(image.displayOrder ?? image.DisplayOrder ?? 0),
  }));
}

export function uploadProductImage({ productId, file, isPrimary = false, displayOrder = 0 }, options = {}) {
  const body = new FormData();
  body.set('ProductId', String(productId));
  body.set('Image', file);
  body.set('IsPrimary', String(isPrimary));
  body.set('DisplayOrder', String(displayOrder));
  return apiRequest(ROUTE, { ...options, method: 'POST', body });
}

export function deleteProductImage(imageId, options = {}) {
  return apiRequest(`${ROUTE}/${encodeURIComponent(imageId)}`, {
    ...options,
    method: 'DELETE',
  });
}

export function updateProductImage(imageId, { file, isPrimary, displayOrder }, options = {}) {
  const body = new FormData();
  if (file) body.set('Image', file);
  if (isPrimary !== undefined) body.set('IsPrimary', String(isPrimary));
  if (displayOrder !== undefined) body.set('DisplayOrder', String(displayOrder));
  return apiRequest(`${ROUTE}/${encodeURIComponent(imageId)}`, {
    ...options,
    method: 'PUT',
    body,
  });
}
