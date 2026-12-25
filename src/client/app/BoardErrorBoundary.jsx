import React from 'react';
import { t, useLang } from '../ui/i18n.js';
import { MessageScreen } from '../ui/MessageScreen.jsx';
import { Button } from '../ui/UiPrimitives.jsx';

function RecoveryScreen() {
  useLang();
  return (
    <MessageScreen title={t('resilience.error.title')} body={t('resilience.error.body')} role="alert">
      <div className="rb-message-screen__actions">
        <Button onClick={() => window.location.reload()}>{t('resilience.reload')}</Button>
      </div>
    </MessageScreen>
  );
}

export class BoardErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <RecoveryScreen /> : this.props.children;
  }
}
