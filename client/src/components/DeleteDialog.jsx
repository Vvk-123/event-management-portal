import { useState } from 'react';
import { api } from '../lib/api.js';
import Dialog from './Dialog.jsx';

/** Asks how to delete an event, then confirms. A hidden event can only be removed. */
export default function DeleteDialog({ event, onClose, onDeleted }) {
  const alreadyHidden = event.status === 'deleted';
  const [mode, setMode] = useState(alreadyHidden ? 'permanent' : 'temporary');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const permanent = mode === 'permanent';

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const remove = permanent ? api.deleteEventPermanently : api.deleteEvent;
      await remove(event.id);
      onDeleted(
        permanent
          ? `"${event.title}" was permanently deleted.`
          : `"${event.title}" was deleted. You can restore it from the Deleted tab.`,
      );
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const option = (value, title, text) => (
    <label className="choice">
      <input
        type="radio"
        name="mode"
        value={value}
        checked={mode === value}
        onChange={() => setMode(value)}
      />
      <span>
        <strong>{title}</strong>
        {text}
      </span>
    </label>
  );

  return (
    <Dialog title={`Delete "${event.title}"?`} onClose={onClose} busy={busy}>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {!alreadyHidden && (
        <fieldset disabled={busy}>
          <legend>How do you want to delete it?</legend>
          {option('temporary', 'Temporarily', 'Hides the event. You can restore it later.')}
          {option('permanent', 'Permanently', 'Removes the event and its photos for good.')}
        </fieldset>
      )}
      {permanent && (
        <p className="alert error">
          This removes the event and {event.photos.length === 1 ? 'its photo' : 'all its photos'}.
          It cannot be undone.
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button quiet" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="button danger" onClick={confirm} disabled={busy}>
          {busy ? 'Deleting…' : permanent ? 'Delete permanently' : 'Delete temporarily'}
        </button>
      </div>
    </Dialog>
  );
}
