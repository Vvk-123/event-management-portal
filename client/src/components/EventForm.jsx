import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { flattenCategories } from '../lib/categories.js';
import { formatSize } from '../lib/format.js';
import { useLoad } from '../lib/useLoad.js';
import Dialog from './Dialog.jsx';
import Field from './Field.jsx';
import TimeZoneSelect from './TimeZoneSelect.jsx';

// The server checks these limits too. Checking here saves a long upload.
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTOS = 10;
const MAX_PHOTO_MB = 5;

const loadCategories = (signal) =>
  api.categories(signal).then(({ data }) => flattenCategories(data));

/** Returns the files that can be added and a message about the ones that cannot. */
function checkFiles(files, currentCount) {
  const problems = [];
  const accepted = files.filter((file) => {
    if (!PHOTO_TYPES.includes(file.type)) {
      problems.push(`"${file.name}" is not a JPEG, PNG or WebP photo.`);
      return false;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      problems.push(`"${file.name}" is larger than ${MAX_PHOTO_MB} MB.`);
      return false;
    }
    return true;
  });
  const space = MAX_PHOTOS - currentCount;
  if (accepted.length > space) problems.push(`You can add up to ${MAX_PHOTOS} photos.`);
  return { accepted: accepted.slice(0, space), message: problems.join(' ') };
}

function PhotoPicker({ photos, onChange, inputProps }) {
  const urls = useRef(new Set());

  // Previews stay in memory until they are released.
  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const add = (event) => {
    const { accepted, message } = checkFiles([...event.target.files], photos.length);
    const added = accepted.map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { file, url };
    });
    onChange([...photos, ...added], message);
    // Lets the same file be chosen again after it is removed.
    event.target.value = '';
  };

  const remove = (photo) => {
    URL.revokeObjectURL(photo.url);
    urls.current.delete(photo.url);
    onChange(
      photos.filter((item) => item !== photo),
      '',
    );
  };

  return (
    <>
      <input {...inputProps} type="file" accept={PHOTO_TYPES.join()} multiple onChange={add} />
      {photos.length > 0 && (
        <ul className="previews">
          {photos.map((photo) => (
            <li key={photo.url}>
              <img src={photo.url} alt="" />
              <span title={photo.file.name}>{photo.file.name}</span>
              <small>{formatSize(photo.file.size)}</small>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove ${photo.file.name}`}
                onClick={() => remove(photo)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function EventForm({ defaultTimeZone, onClose, onCreated }) {
  const { data: categories, error: categoriesError } = useLoad(loadCategories);
  const [values, setValues] = useState({
    title: '',
    description: '',
    categoryId: '',
    publishAt: '',
    timeZone: defaultTimeZone,
  });
  const [photos, setPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = useCallback((name, value) => {
    setValues((old) => ({ ...old, [name]: value }));
    setErrors((old) => ({ ...old, [name]: undefined }));
  }, []);
  const bind = (name) => ({
    value: values[name],
    onChange: (event) => change(name, event.target.value),
  });

  const submit = async (event) => {
    event.preventDefault();
    const form = new FormData();
    Object.entries(values).forEach(([name, value]) => form.append(name, value));
    photos.forEach(({ file }) => form.append('photos', file));

    setSaving(true);
    setErrors({});
    setFormError('');
    try {
      const { data } = await api.createEvent(form);
      onCreated(data);
    } catch (error) {
      setErrors(error.fields ?? {});
      setFormError(
        Object.keys(error.fields ?? {}).length
          ? 'Please correct the fields marked below.'
          : error.message,
      );
      setSaving(false);
    }
  };

  return (
    <Dialog title="Add event" onClose={onClose} busy={saving} wide>
      {/* The server validates every field, so each message appears in one style. */}
      <form onSubmit={submit} noValidate>
        {(formError || categoriesError) && (
          <p className="alert error" role="alert">
            {formError || categoriesError.message}
          </p>
        )}
        <Field label="Title" error={errors.title}>
          {(props) => <input {...props} {...bind('title')} maxLength={150} autoFocus />}
        </Field>
        <Field label="Description" error={errors.description}>
          {(props) => (
            <textarea {...props} {...bind('description')} rows={4} maxLength={5000} />
          )}
        </Field>
        <Field label="Category" error={errors.categoryId}>
          {(props) => (
            <select {...props} {...bind('categoryId')}>
              <option value="">{categories ? 'Choose a category' : 'Loading…'}</option>
              {categories?.map(({ id, path }) => (
                <option key={id} value={id}>
                  {path}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="field-row">
          <Field label="Publish date and time" error={errors.publishAt}>
            {(props) => <input {...props} {...bind('publishAt')} type="datetime-local" />}
          </Field>
          <Field label="Timezone" error={errors.timeZone}>
            {(props) => (
              <TimeZoneSelect
                {...props}
                value={values.timeZone}
                onChange={(value) => change('timeZone', value)}
              />
            )}
          </Field>
        </div>
        <Field
          label="Photos"
          hint={`1 to ${MAX_PHOTOS} photos. JPEG, PNG or WebP, up to ${MAX_PHOTO_MB} MB each.`}
          error={errors.photos}
        >
          {(props) => (
            <PhotoPicker
              inputProps={props}
              photos={photos}
              onChange={(next, message) => {
                setPhotos(next);
                setErrors((old) => ({ ...old, photos: message }));
              }}
            />
          )}
        </Field>
        <div className="dialog-actions">
          <button type="button" className="button quiet" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Saving…' : 'Add event'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
