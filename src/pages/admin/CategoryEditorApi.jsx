import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { createCategory, getCategory, updateCategory, uploadCategoryImage } from '../../services/productService.js';
import { PageHeading } from './AdminShared.jsx';

export default function CategoryEditorApi({ editing = false }) {
  const { t } = useLocale();
  const { id } = useParams();
  const navigate = useNavigate();
  const [category, setCategory] = useState(null);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [savedCategoryId, setSavedCategoryId] = useState(null);

  useEffect(() => {
    if (!editing) return undefined;
    const controller = new AbortController();
    getCategory(id, { signal: controller.signal })
      .then(setCategory)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [editing, id]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setImagePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const values = new FormData(event.currentTarget);
    try {
      const value = { name: values.get('name'), description: values.get('description') };
      const currentId = editing ? id : savedCategoryId;
      const savedCategory = currentId
        ? await updateCategory(currentId, value)
        : await createCategory(value);
      const categoryId = savedCategory?.id ?? currentId;
      if (!categoryId) throw new Error('The category was saved, but its ID was not returned.');
      if (!currentId) setSavedCategoryId(categoryId);
      if (imageFile) await uploadCategoryImage(categoryId, imageFile);
      navigate('/admin/categories');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeading
        title={editing ? 'Edit category' : 'Add category'}
        description={editing ? 'Update category details.' : 'Create a new aisle for your customers to explore.'}
      />
      <ApiFeedback
        loading={loading}
        error={error && !category && editing ? error : null}
        loadingLabel={t('Loading category...')}
        errorLabel={t('Could not load category:')}
      />
      {!loading && (!editing || category) && (
        <form className="panel edit-form" onSubmit={submit}>
          <div className="form-body">
            <label className="field">
              {t('Category name')}
              <input name="name" required maxLength="150" defaultValue={category?.name ?? ''} />
            </label>
            <label className="field">
              {t('Short description')}
              <textarea name="description" rows="3" maxLength="4000" defaultValue={category?.description ?? ''} />
            </label>
            <label className="field">
              {t('Category image')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <p className="category-image-hint">
              {t('Accepted image formats: JPEG, PNG, or WebP (up to 10 MB).')}
            </p>
            {(imagePreview || category?.imageUrl) && (
              <div className="category-image-preview">
                <img src={imagePreview || category.imageUrl} alt={t('Category image preview')} />
                {imageFile && (
                  <button className="button button-outline" type="button" onClick={() => setImageFile(null)}>
                    {t('Remove selected image')}
                  </button>
                )}
              </div>
            )}
            {error && <div className="form-error" role="alert">{error.message}</div>}
          </div>
          <div className="form-footer">
            <button className="button button-dark" type="submit" disabled={saving}>
              <Save size={16} />
              {saving ? t('Saving...') : editing || savedCategoryId ? t('Save changes') : t('Create category')}
            </button>
          </div>
        </form>
      )}
    </>
  );
}