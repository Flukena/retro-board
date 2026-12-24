import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { refreshUploadDirectory, UPLOAD_DIRECTORY_BACK_LOG, UPLOAD_DIRECTORY_LOST_LOG } from './upload-directory.js';

const recordingLog = () => {
  const messages = [];
  return { messages, log: message => messages.push(message), error: message => messages.push(message) };
};

test('a deleted upload directory is unavailable until it returns, and each change is logged once', async t => {
  const root = await mkdtemp(join(tmpdir(), 'upload-directory-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'uploads');
  await mkdir(directory);
  const uploadState = { directoryAvailable: true };
  const log = recordingLog();
  const refresh = () => refreshUploadDirectory(uploadState, { io: fs.promises, directory, log });

  await refresh();
  assert.equal(uploadState.directoryAvailable, true);
  assert.deepEqual(log.messages, []);

  await rm(directory, { recursive: true });
  await refresh();
  await refresh();
  assert.equal(uploadState.directoryAvailable, false);
  assert.deepEqual(log.messages, [UPLOAD_DIRECTORY_LOST_LOG]);

  await mkdir(directory);
  await refresh();
  assert.equal(uploadState.directoryAvailable, true);
  assert.deepEqual(log.messages, [UPLOAD_DIRECTORY_LOST_LOG, UPLOAD_DIRECTORY_BACK_LOG]);
});

test('a directory that can be read but not written is unavailable', async () => {
  const readOnlyMount = { async access(_directory, mode) {
    if (mode & fs.constants.W_OK) throw Object.assign(new Error('read-only file system'), { code: 'EROFS' });
  }, async stat() { return { nlink: 2 }; } };
  const uploadState = { directoryAvailable: true };
  await refreshUploadDirectory(uploadState, { io: readOnlyMount, directory: '/uploads', log: recordingLog() });
  assert.equal(uploadState.directoryAvailable, false);
});

test('a mount whose source directory was deleted is unavailable although access still passes', async () => {
  // What Linux reports for such a bind mount: every access check passes and the link count drops to zero.
  const orphanedMount = { async access() {}, async stat() { return { nlink: 0 }; } };
  const uploadState = { directoryAvailable: true };
  const log = recordingLog();
  await refreshUploadDirectory(uploadState, { io: orphanedMount, directory: '/uploads', log });
  assert.equal(uploadState.directoryAvailable, false);
  assert.deepEqual(log.messages, [UPLOAD_DIRECTORY_LOST_LOG]);
});
