import React, { useId } from 'react';
import { surfaceClass, SURFACE_KIND } from './ui-variants.js';
import './ui.css';
import './message-screen.css';

/** The page shown in place of a room: one card that says what happened and holds what to do next. */
export function MessageScreen({ title, body, role, busy, children }) {
  const titleId = useId();
  return (
    <main className="rb-message-screen" aria-busy={busy}>
      <section className={`${surfaceClass(SURFACE_KIND.CARD)} rb-message-screen__card`} role={role} aria-labelledby={titleId}>
        <h1 id={titleId} className="rb-message-screen__title">{title}</h1>
        <p className="rb-message-screen__body">{body}</p>
        {children}
      </section>
    </main>
  );
}
