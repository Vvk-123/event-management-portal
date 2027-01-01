const labels = { published: 'Published', waiting: 'Waiting', deleted: 'Deleted' };

export default function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{labels[status]}</span>;
}
