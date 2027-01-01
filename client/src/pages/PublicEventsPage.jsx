import { useCallback, useState } from 'react';
import EventForm from '../components/EventForm.jsx';
import Pagination from '../components/Pagination.jsx';
import TimeZoneSelect from '../components/TimeZoneSelect.jsx';
import { useAuth } from '../context/auth.js';
import { api } from '../lib/api.js';
import { useViewTimeZone } from '../lib/timeZones.js';
import { useLoad } from '../lib/useLoad.js';

function EventCard({ event }) {
  return (
    <li className="event-card">
      <div className="photo-strip" tabIndex={event.photos.length > 1 ? 0 : undefined}>
        {event.photos.map((photo) => (
          <img key={photo.id} src={photo.url} alt={photo.originalName} loading="lazy" />
        ))}
      </div>
      <div className="event-card-body">
        <p className="category">{event.category.name}</p>
        <h2>{event.title}</h2>
        <p className="description">{event.description}</p>
        <time dateTime={event.localTime.dateTime}>{event.localTime.text}</time>
      </div>
    </li>
  );
}

export default function PublicEventsPage() {
  const { user } = useAuth();
  const [timeZone, setTimeZone] = useViewTimeZone();
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(
    (signal) => api.publicEvents({ timeZone, page, limit: 12 }, signal),
    [timeZone, page],
  );
  const { data, error, reload } = useLoad(load);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Public events</h1>
        <div className="head-tools">
          <label className="inline-field">
            Show times in
            <TimeZoneSelect value={timeZone} onChange={setTimeZone} />
          </label>
          {user && (
            <button type="button" className="button" onClick={() => setAdding(true)}>
              Add event
            </button>
          )}
        </div>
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
      {!data && !error && <p className="page-message">Loading events…</p>}
      {data?.data.length === 0 && (
        <p className="empty">No events are published yet. Please check again later.</p>
      )}
      <ul className="event-cards">
        {data?.data.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </ul>
      {data && (
        <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
      )}

      {adding && user && (
        <EventForm
          defaultTimeZone={user.timeZone}
          onClose={() => setAdding(false)}
          onCreated={(event) => {
            setAdding(false);
            setMessage(`"${event.title}" was added. Publish time: ${event.localTime.text}.`);
            reload();
          }}
        />
      )}
    </div>
  );
}
