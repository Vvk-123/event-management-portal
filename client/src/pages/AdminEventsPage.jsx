import { useCallback, useEffect, useState } from 'react';
import DeleteDialog from '../components/DeleteDialog.jsx';
import EventDetails from '../components/EventDetails.jsx';
import EventForm from '../components/EventForm.jsx';
import Pagination from '../components/Pagination.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TimeZoneSelect from '../components/TimeZoneSelect.jsx';
import { useAuth } from '../context/auth.js';
import { api } from '../lib/api.js';
import { plural } from '../lib/format.js';
import { useViewTimeZone } from '../lib/timeZones.js';
import { useLoad } from '../lib/useLoad.js';

const filters = [
  ['all', 'All'],
  ['published', 'Published'],
  ['waiting', 'Not published'],
  ['deleted', 'Deleted'],
];
const emptyMessages = {
  all: 'No events yet. Add your first event to get started.',
  published: 'No events are published yet.',
  waiting: 'No events are waiting to be published.',
  deleted: 'No deleted events.',
};
const REFRESH_MS = 30000;

export default function AdminEventsPage() {
  const { user } = useAuth();
  const [timeZone, setTimeZone] = useViewTimeZone();
  const [view, setView] = useState({ status: 'all', page: 1 });
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  const load = useCallback(
    (signal) => api.events({ ...view, timeZone, limit: 10 }, signal),
    [view, timeZone],
  );
  const { data, error, reload } = useLoad(load);

  // An event changes from waiting to published as time passes, so refresh the list.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  // Deleting the last event of the last page leaves that page empty.
  const lastPage = Math.max(data?.pagination.totalPages ?? 1, 1);
  const isCurrent = data?.pagination.page === view.page;
  if (isCurrent && view.page > lastPage) setView({ ...view, page: lastPage });

  const finish = (text) => {
    setDialog(null);
    setMessage({ type: 'success', text });
    reload();
  };

  const restore = async (event) => {
    setRestoringId(event.id);
    try {
      await api.restoreEvent(event.id);
      finish(`"${event.title}" was restored.`);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setRestoringId(null);
    }
  };

  const close = () => setDialog(null);
  const notice = error ? { type: 'error', text: error.message } : message;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Manage events</h1>
        <button type="button" className="button" onClick={() => setDialog({ type: 'add' })}>
          Add event
        </button>
      </div>

      <div className="toolbar">
        <div className="tabs" role="group" aria-label="Filter by status">
          {filters.map(([status, label]) => (
            <button
              key={status}
              type="button"
              aria-pressed={view.status === status}
              onClick={() => {
                setView({ status, page: 1 });
                setMessage(null);
              }}
            >
              {label}
              {data && <span className="count">{data.counts[status]}</span>}
            </button>
          ))}
        </div>
        <label className="inline-field">
          Show times in
          <TimeZoneSelect value={timeZone} onChange={setTimeZone} />
        </label>
      </div>

      {notice && (
        <p className={`alert ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}

      {!data && !error && <p className="page-message">Loading events…</p>}
      {data?.data.length === 0 && <p className="empty">{emptyMessages[view.status]}</p>}
      {data?.data.length > 0 && (
        <table className="events-table">
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Publish time</th>
              <th scope="col">Status</th>
              <th scope="col">Created by</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.data.map((event) => (
              <tr key={event.id}>
                <td>
                  <button
                    type="button"
                    className="event-cell"
                    onClick={() => setDialog({ type: 'details', event })}
                  >
                    {event.photos[0] ? (
                      <img src={event.photos[0].url} alt="" loading="lazy" />
                    ) : (
                      <span className="no-photo" />
                    )}
                    <span>
                      <strong>{event.title}</strong>
                      <small>
                        {event.category.name}, {plural(event.photos.length, 'photo')}
                      </small>
                    </span>
                  </button>
                </td>
                <td data-label="Publish time">{event.localTime.text}</td>
                <td data-label="Status">
                  <StatusBadge status={event.status} />
                </td>
                <td data-label="Created by">
                  <span>
                    {event.creator.name}
                    <small>@{event.creator.username}</small>
                  </span>
                </td>
                <td className="row-actions">
                  {event.status === 'deleted' && (
                    <button
                      type="button"
                      className="button quiet"
                      disabled={restoringId === event.id}
                      onClick={() => restore(event)}
                    >
                      Restore
                    </button>
                  )}
                  <button
                    type="button"
                    className="button quiet danger-text"
                    onClick={() => setDialog({ type: 'delete', event })}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data && (
        <Pagination
          page={view.page}
          totalPages={data.pagination.totalPages}
          onChange={(page) => setView({ ...view, page })}
        />
      )}

      {dialog?.type === 'add' && (
        <EventForm
          defaultTimeZone={user.timeZone}
          onClose={close}
          onCreated={(event) =>
            finish(`"${event.title}" was added. Publish time: ${event.localTime.text}.`)
          }
        />
      )}
      {dialog?.type === 'details' && <EventDetails event={dialog.event} onClose={close} />}
      {dialog?.type === 'delete' && (
        <DeleteDialog event={dialog.event} onClose={close} onDeleted={finish} />
      )}
    </div>
  );
}
