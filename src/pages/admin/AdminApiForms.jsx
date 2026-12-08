import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Save, Star, Trash2, UploadCloud } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeading } from './AdminShared.jsx';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { categoriesFromProducts, createCategory, createProduct, getProduct, listCategories, listProducts, updateProduct } from '../../services/productService.js';
import { deleteProductImage, listProductImages, updateProductImage, uploadProductImage } from '../../services/productImageService.js';
import { createManagedUser } from '../../services/userService.js';

function FormPanel({ children, onSubmit, submitLabel = 'Save changes', submitting, success, error }) {
  const { t } = useLocale();
  return <form className="panel edit-form" onSubmit={(event) => { event.preventDefault(); onSubmit(event); }}><div className="form-body">{children}{error && <div className="form-error" role="alert">{error.message}</div>}</div><div className="form-footer">{success && <span className="form-success">{t('Saved successfully.')}</span>}<button className="button button-dark" type="submit" disabled={submitting}><Save size={16} />{submitting ? t('Saving...') : t(submitLabel)}</button></div></form>;
}

function ProductForm({ editing = false }) {
  const { t } = useLocale();
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      listProducts({ signal: controller.signal }),
      listCategories({ signal: controller.signal }),
      editing ? getProduct(id, { signal: controller.signal }) : Promise.resolve(null),
    ])
      .then(([products, categoryRows, currentProduct]) => {
        setCategories(categoriesFromProducts(products, categoryRows));
        setProduct(currentProduct);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [editing, id]);

  async function saveProduct(event) {
    setSubmitting(true);
    setError(null);
    setSuccess(false);
    const values = new FormData(event.currentTarget);
    const data = {
      name: values.get('name'),
      description: values.get('description'),
      price: values.get('price'),
      categoryId: values.get('categoryId'),
      inventory: values.get('inventory'),
    };
    try {
      if (editing) await updateProduct(id, data);
      else await createProduct(data);
      setSuccess(true);
      if (!editing) navigate('/admin/products');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  const initialCategoryId = product?.categoryId || categories[0]?.id || '';
  return <>
    <PageHeading title={t(editing ? 'Update product' : 'Add new product')} description={editing ? t('Edit details for {product}.', { product: product?.name ? t(product.name) : '' }) : t('Give your customers something lovely to add to their basket.')} />
    <ApiFeedback loading={loading} error={error && !product && editing ? error : null} loadingLabel={t('Loading product details...')} errorLabel={t('Could not load product details:')} />
    {!loading && (!editing || product) && <FormPanel onSubmit={saveProduct} submitting={submitting} success={success} error={error} submitLabel={editing ? 'Save changes' : 'Create product'}>
      <div className="form-section-title"><span>01</span><div><h2>{t('Product details')}</h2><p>{t('Changes will appear in your customer storefront.')}</p></div></div>
      <div className="form-grid">
        <label className="field full-field">{t('Product name')}<input name="name" required defaultValue={product?.name ?? ''} placeholder={t('e.g. Garden-fresh tomatoes')} /></label>
        <label className="field">{t('Category')}{categories.length > 0 ? <select name="categoryId" required defaultValue={initialCategoryId}><option value="" disabled>{t('Choose a category')}</option>{categories.map((category) => <option value={category.id} key={category.id}>{t(category.name)}</option>)}</select> : <input name="categoryId" type="number" min="1" required defaultValue={product?.categoryId ?? ''} placeholder={t('Enter category ID')} />}<small>{t('Category choices are read from existing products; enter an ID if none are available.')}</small></label>
        <label className="field">{t('SKU')}<input disabled placeholder={t('Generated automatically')} /></label>
        <label className="field">{t('Price (₹)')}<input name="price" type="number" min="0" step="0.01" required defaultValue={product?.price ?? ''} placeholder="0.00" /></label>
        <label className="field">{t('Stock quantity')}<input name="inventory" type="number" min="0" required defaultValue={product?.inventory ?? ''} placeholder="0" /></label>
        <label className="field full-field">{t('Description')}<textarea name="description" rows="4" defaultValue={product?.description ?? ''} placeholder={t('What makes this one special?')} /></label>
        <label className="check-field"><input type="checkbox" defaultChecked disabled /> {t('Available for online orders')}</label>
      </div>
    </FormPanel>}
  </>;
}

export function AddProduct() {
  return <ProductForm />;
}

export function UpdateProduct() {
  return <ProductForm editing />;
}

export function AddCategory() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  async function saveCategory(event) {
    setSubmitting(true);
    setError(null);
    const values = new FormData(event.currentTarget);
    try {
      await createCategory({ name: values.get('name'), description: values.get('description') });
      setSuccess(true);
      navigate('/admin/categories');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  return <><PageHeading title={t('Add category action')} description={t('Create a new aisle for your customers to explore.')} /><FormPanel onSubmit={saveCategory} submitting={submitting} success={success} error={error} submitLabel="Create category"><div className="form-section-title"><span>01</span><div><h2>{t('Category details')}</h2><p>{t('Choose a name that feels clear and easy to find.')}</p></div></div><div className="form-grid"><label className="field full-field">{t('Category name')}<input name="name" required placeholder={t('e.g. Fresh produce')} /></label><label className="field full-field">{t('Short description')}<textarea name="description" rows="3" placeholder={t('A short note about what shoppers will find.')} /></label></div></FormPanel></>;
}

export function AddProductImage() {
  const { t } = useLocale();
  const { id } = useParams();
  const [images, setImages] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listProductImages(id, { signal: controller.signal })
      .then(setImages)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id, reloadKey]);

  async function upload() {
    if (!file) return;
    setSubmitting(true);
    setError(null);
    try {
      await uploadProductImage({ productId: id, file, isPrimary: images.length === 0, displayOrder: images.length });
      setFile(null);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  async function removeImage(imageId) {
    try {
      await deleteProductImage(imageId);
      setImages((current) => current.filter((image) => image.id !== imageId));
    } catch (requestError) {
      setError(requestError);
    }
  }

  async function setPrimaryImage(imageId) {
    try {
      await updateProductImage(imageId, { isPrimary: true });
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError);
    }
  }

  async function moveImage(image, amount) {
    const sorted = [...images].sort((left, right) => left.displayOrder - right.displayOrder || Number(left.id) - Number(right.id));
    const currentIndex = sorted.findIndex((entry) => entry.id === image.id);
    const adjacent = sorted[currentIndex + amount];
    if (!adjacent) return;
    try {
      await updateProductImage(adjacent.id, { displayOrder: image.displayOrder });
      await updateProductImage(image.id, { displayOrder: adjacent.displayOrder });
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError);
    }
  }

  return <><PageHeading title="Product images" description={t('Manage images shown for {product}.', { product: `#${id}` })} /><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading product images...')} errorLabel={t('Could not load product images:')} onRetry={() => setReloadKey((key) => key + 1)} /><section className="panel image-manager"><div className="form-section-title"><span><ImagePlus size={18} /></span><div><h2>{t('Product gallery')}</h2><p>{t('Use clear, well-lit images. JPG, PNG or WebP up to 10 MB.')}</p></div></div><div className="image-gallery">{images.map((image) => <div className="image-preview" key={image.id}><img src={image.url} alt="" /><span>{image.isPrimary ? t('Primary image') : t('Product image')} · {image.displayOrder}</span><div className="row-actions"><button className="icon-button small-icon" type="button" title={t('Set primary image')} aria-label={t('Set primary image')} disabled={image.isPrimary} onClick={() => setPrimaryImage(image.id)}><Star size={15} fill={image.isPrimary ? 'currentColor' : 'none'} /></button><button className="icon-button small-icon" type="button" title={t('Move image earlier')} aria-label={t('Move image earlier')} disabled={image.displayOrder === 0} onClick={() => moveImage(image, -1)}><ArrowUp size={15} /></button><button className="icon-button small-icon" type="button" title={t('Move image later')} aria-label={t('Move image later')} onClick={() => moveImage(image, 1)}><ArrowDown size={15} /></button><label className="icon-button small-icon" title={t('Replace image')}><UploadCloud size={15} /><input className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const replacement = event.target.files?.[0]; if (replacement) updateProductImage(image.id, { file: replacement }).then(() => setReloadKey((key) => key + 1)).catch(setError); }} /></label><button className="icon-button small-icon image-delete" type="button" title={t('Delete image')} aria-label={t('Delete image')} onClick={() => removeImage(image.id)}><Trash2 size={15} /></button></div></div>)}<label className="upload-tile"><UploadCloud size={24} /><b>{file?.name ?? t('Choose an image')}</b><span>{t('or drag and drop it here')}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label></div>{error && <div className="form-error" role="alert">{error.message}</div>}<div className="form-footer"><button className="button button-dark" type="button" disabled={!file || submitting} onClick={upload}><ImagePlus size={16} />{submitting ? t('Uploading...') : t('Add image')}</button></div></section></>;
}

export function UserRegistration() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  async function saveUser(event) {
    setSubmitting(true);
    setError(null);
    const values = new FormData(event.currentTarget);
    try {
      await createManagedUser({
        firstName: values.get('firstName'),
        lastName: values.get('lastName'),
        email: values.get('email'),
        phoneNumber: values.get('phoneNumber'),
        loginName: values.get('loginName'),
        password: values.get('password'),
        role: values.get('role'),
      });
      setSuccess(true);
      navigate('/admin/users');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  return <><PageHeading title={t('Register a user')} description={t('Add a customer or team member to RetailShop.')} /><FormPanel onSubmit={saveUser} submitting={submitting} success={success} error={error} submitLabel="Create account"><div className="form-section-title"><span>01</span><div><h2>{t('Personal information')}</h2><p>{t('Create credentials and choose the account role.')}</p></div></div><div className="form-grid"><label className="field">{t('First name')}<input name="firstName" required placeholder={t('First name')} /></label><label className="field">{t('Last name')}<input name="lastName" required placeholder={t('Last name')} /></label><label className="field">{t('Email address')}<input name="email" type="email" required placeholder={t('name@example.com')} /></label><label className="field">{t('Phone number')}<input name="phoneNumber" type="tel" placeholder={t('(555) 000-0000')} /></label><label className="field">{t('Login name')}<input name="loginName" required minLength="3" pattern="[a-zA-Z0-9._-]+" autoComplete="username" /></label><label className="field">{t('Role')}<select name="role" defaultValue="Customer"><option value="Customer">{t('Customer')}</option><option value="CSR">CSR</option><option value="Admin">{t('Admin')}</option></select></label><label className="field">{t('Password')}<input name="password" type="password" minLength="8" required autoComplete="new-password" /></label></div></FormPanel></>;
}
