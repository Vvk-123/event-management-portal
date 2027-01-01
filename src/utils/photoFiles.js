const fs = require('fs/promises');
const path = require('path');
const uploads = require('../config/uploads');
const { imageTypes, SIGNATURE_LENGTH } = require('./imageType');

const photoUrl = (fileName) => `${uploads.publicPath}/${fileName}`;

/** Deletes photo files. One that is already gone is fine; other problems are logged. */
async function deletePhotoFiles(fileNames) {
  await Promise.all(
    fileNames.map(async (fileName) => {
      try {
        await fs.rm(path.join(uploads.directory, path.basename(fileName)), { force: true });
      } catch (err) {
        console.error(`Could not delete photo ${fileName}:`, err);
      }
    }),
  );
}

/** Checks the content of a saved file, because its name and type can be faked. */
async function isRealImage({ path: filePath, mimetype }) {
  const file = await fs.open(filePath);
  try {
    const { buffer, bytesRead } = await file.read(
      Buffer.alloc(SIGNATURE_LENGTH),
      0,
      SIGNATURE_LENGTH,
    );
    return imageTypes[mimetype].matches(buffer.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}

module.exports = { photoUrl, deletePhotoFiles, isRealImage };
