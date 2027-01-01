import { formatSize, formatType } from '../lib/format.js';
import Dialog from './Dialog.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function EventDetails({ event, onClose }) {
  return (
    <Dialog title={event.title} onClose={onClose} wide>
      <p className="description">{event.description}</p>
      <dl className="details">
        <dt>Status</dt>
        <dd>
          <StatusBadge status={event.status} />
        </dd>
        <dt>Category</dt>
        <dd>{event.category.name}</dd>
        <dt>Publish time</dt>
        <dd>{event.localTime.text}</dd>
        <dt>Scheduled in</dt>
        <dd>{event.timeZone}</dd>
        <dt>Created by</dt>
        <dd>
          {event.creator.name} (@{event.creator.username})
        </dd>
      </dl>
      <h3>Photos ({event.photos.length})</h3>
      <ul className="photo-grid">
        {event.photos.map((photo) => (
          <li key={photo.id}>
            <a href={photo.url} target="_blank" rel="noreferrer">
              <img src={photo.url} alt={photo.originalName} loading="lazy" />
            </a>
            <span title={photo.originalName}>{photo.originalName}</span>
            <small>
              {formatType(photo.mimeType)}, {formatSize(photo.size)}
            </small>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
