import { useState } from 'react';
import Dialog from '../components/Dialog.jsx';
import Field from '../components/Field.jsx';
import { api } from '../lib/api.js';
import { flattenCategories } from '../lib/categories.js';
import { useLoad } from '../lib/useLoad.js';

const loadCategories = (signal) => api.categories(signal).then(({ data }) => data);

/** One level of the tree. It renders itself again for each level below. */
function CategoryTree({ nodes, onAdd }) {
  return (
    <ul className="tree">
      {nodes.map((category) => (
        <li key={category.id}>
          <div className="tree-row">
            <span>{category.name}</span>
            <button
              type="button"
              className="button quiet small"
              aria-label={`Add a subcategory to ${category.name}`}
              onClick={() => onAdd(category.id)}
            >
              Add subcategory
            </button>
          </div>
          {category.children.length > 0 && (
            <CategoryTree nodes={category.children} onAdd={onAdd} />
          )}
        </li>
      ))}
    </ul>
  );
}

function CategoryForm({ categories, initialParentId, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState(initialParentId ?? '');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { data } = await api.createCategory({
        name,
        parentId: parentId === '' ? null : Number(parentId),
      });
      onCreated(data);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  };

  const nameError =
    error?.fields.name ?? (error?.code === 'CATEGORY_EXISTS' ? error.message : undefined);

  return (
    <Dialog title="Add category" onClose={onClose} busy={saving}>
      <form onSubmit={submit} noValidate>
        {error && !nameError && !error.fields.parentId && (
          <p className="alert error" role="alert">
            {error.message}
          </p>
        )}
        <Field label="Name" error={nameError}>
          {(props) => (
            <input
              {...props}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              autoFocus
            />
          )}
        </Field>
        <Field label="Inside" error={error?.fields.parentId}>
          {(props) => (
            <select
              {...props}
              value={parentId}
              onChange={(event) => setParentId(event.target.value)}
            >
              <option value="">No parent (top level)</option>
              {categories.map(({ id, path }) => (
                <option key={id} value={id}>
                  {path}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="dialog-actions">
          <button type="button" className="button quiet" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Saving…' : 'Add category'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export default function CategoriesPage() {
  const { data: tree, error, reload } = useLoad(loadCategories);
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState('');

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1>Categories</h1>
        <button
          type="button"
          className="button"
          disabled={!tree}
          onClick={() => setForm({ parentId: null })}
        >
          Add category
        </button>
      </div>

      {error && (
        <p className="alert error" role="alert">
          {error.message}
        </p>
      )}
      {message && !error && (
        <p className="alert success" role="status">
          {message}
        </p>
      )}
      {!tree && !error && <p className="page-message">Loading categories…</p>}
      {tree?.length === 0 && <p className="empty">No categories yet. Add the first one.</p>}
      {tree?.length > 0 && (
        <div className="panel">
          <CategoryTree nodes={tree} onAdd={(parentId) => setForm({ parentId })} />
        </div>
      )}

      {form && (
        <CategoryForm
          categories={flattenCategories(tree)}
          initialParentId={form.parentId}
          onClose={() => setForm(null)}
          onCreated={({ name }) => {
            setForm(null);
            setMessage(`"${name}" was added.`);
            reload();
          }}
        />
      )}
    </div>
  );
}
