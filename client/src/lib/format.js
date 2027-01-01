export const formatSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const formatType = (mimeType) => mimeType.replace('image/', '').toUpperCase();

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
