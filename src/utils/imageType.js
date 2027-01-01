const SIGNATURE_LENGTH = 12;

const startsWith = (bytes) => (buffer) =>
  buffer.subarray(0, bytes.length).equals(Buffer.from(bytes));

/** Supported photo types, with the first bytes that every real file of that type has. */
const imageTypes = {
  'image/jpeg': { extension: '.jpg', matches: startsWith([0xff, 0xd8, 0xff]) },
  'image/png': {
    extension: '.png',
    matches: startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  'image/webp': {
    extension: '.webp',
    matches: (buffer) =>
      buffer.toString('latin1', 0, 4) === 'RIFF' &&
      buffer.toString('latin1', 8, 12) === 'WEBP',
  },
};

module.exports = { imageTypes, SIGNATURE_LENGTH };
