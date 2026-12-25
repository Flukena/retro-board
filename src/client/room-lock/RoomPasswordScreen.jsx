import React from 'react';
import { MessageScreen } from '../ui/MessageScreen.jsx';
import { t } from '../ui/i18n.js';
import PasswordPrompt from './PasswordPrompt.jsx';

/** Full-page password prompt shown before a locked board boots. */
export default function RoomPasswordScreen({ onUnlock }) {
  return (
    <MessageScreen title={t('roomLock.prompt.title')} body={t('roomLock.prompt.body')}>
      <PasswordPrompt submit={onUnlock} submitLabel={t('roomLock.prompt.submit')} />
    </MessageScreen>
  );
}
