import { constants } from 'node:fs';

const DIRECTORY_ACCESS = constants.R_OK | constants.W_OK | constants.X_OK;
const DELETED_DIRECTORY_LINK_COUNT = 0;
const DELETED_DIRECTORY_MESSAGE = 'the upload directory was deleted';
export const UPLOAD_DIRECTORY_LOST_LOG = '[yjs] upload directory unavailable';
export const UPLOAD_DIRECTORY_BACK_LOG = '[yjs] upload directory available again';

async function assertDirectoryUsable(io, directory) {
  await io.access(directory, DIRECTORY_ACCESS);
  // A Linux bind mount outlives its deleted source: access still passes there, but nothing can be created.
  const { nlink } = await io.stat(directory);
  if (nlink === DELETED_DIRECTORY_LINK_COUNT) throw new Error(DELETED_DIRECTORY_MESSAGE);
}

/**
 * Records in uploadState whether images can still be listed, read and written. Readiness answers from the
 * recorded value, so a public readiness request never touches the disk. Never rejects; logs only on a change.
 */
export async function refreshUploadDirectory(uploadState, { io, directory, log }) {
  let failure = null;
  try {
    await assertDirectoryUsable(io, directory);
  } catch (error) {
    failure = error;
  }
  const available = failure === null;
  if (available !== uploadState.directoryAvailable) {
    if (available) log.log(UPLOAD_DIRECTORY_BACK_LOG);
    else log.error(UPLOAD_DIRECTORY_LOST_LOG, { err: failure.message });
  }
  uploadState.directoryAvailable = available;
}
