import React from 'react';
import { gotoLanding } from './router.js';
import { ROOM_SESSION_ERROR } from '../session/room-session.js';
import { MessageScreen } from '../ui/MessageScreen.jsx';
import { Button } from '../ui/UiPrimitives.jsx';
import { BUTTON_VARIANT } from '../ui/ui-variants.js';
import { t } from '../ui/i18n.js';

// Full-page status shown while a room link is checked, or why it failed.
const statusCopy = (status, retryAfterSeconds) => {
  if (status === ROOM_SESSION_ERROR.INVALID) {
    return {
      title: t('room.bootstrap.invalid.title'),
      body: t('room.bootstrap.invalid.body'),
    };
  }
  if (status === ROOM_SESSION_ERROR.RATE_LIMITED) {
    return {
      title: t('room.bootstrap.rateLimited.title'),
      body: t('room.bootstrap.rateLimited.body', { seconds: retryAfterSeconds || 2 }),
    };
  }
  if (status === ROOM_SESSION_ERROR.UNAVAILABLE) {
    return {
      title: t('room.bootstrap.unavailable.title'),
      body: t('room.bootstrap.unavailable.body'),
    };
  }
  return {
    title: t('room.bootstrap.checking.title'),
    body: t('room.bootstrap.checking.body'),
  };
};

export default function RoomBootstrapScreen({ status, retryAfterSeconds, onRetry, publicFull = false }) {
  const copy = publicFull ? { title: t('public.full'), body: t('public.watch') } : statusCopy(status, retryAfterSeconds);
  const checking = status === 'checking';
  return (
    <MessageScreen title={copy.title} body={copy.body} role={checking ? 'status' : 'alert'} busy={checking}>
      {!checking && (
        <div className="rb-message-screen__actions">
          <Button onClick={gotoLanding}>{t('room.bootstrap.home')}</Button>
          <Button variant={BUTTON_VARIANT.PRIMARY} onClick={onRetry}>{t('room.bootstrap.retry')}</Button>
        </div>
      )}
    </MessageScreen>
  );
}
