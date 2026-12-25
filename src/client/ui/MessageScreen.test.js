import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { withChromeModule } from '../../test-support/chrome-test-helper.js';

const TITLE = 'Room is full';

test('a message screen is one named card whose title is the page heading', async () => {
  await withChromeModule('/src/client/ui/MessageScreen.jsx', ({ MessageScreen }) => {
    const markup = renderToStaticMarkup(
      React.createElement(MessageScreen, { title: TITLE, body: 'Try later', role: 'alert' }, React.createElement('button', null, 'Retry')),
    );
    const headingId = markup.match(new RegExp(`<h1 id="([^"]+)"[^>]*>${TITLE}</h1>`))?.[1];
    assert.ok(headingId, markup);
    assert.match(markup, new RegExp(`<section[^>]*role="alert"[^>]*aria-labelledby="${headingId}"`));
    assert.ok(markup.indexOf('Try later') < markup.indexOf('Retry'), 'the explanation comes before the action');
  });
});

test('a message screen says it is busy only while something is being checked', async () => {
  await withChromeModule('/src/client/ui/MessageScreen.jsx', ({ MessageScreen }) => {
    const markup = (busy) => renderToStaticMarkup(React.createElement(MessageScreen, { title: TITLE, body: 'Checking', busy }));
    assert.match(markup(true), /<main[^>]*aria-busy="true"/);
    assert.doesNotMatch(markup(undefined), /aria-busy/);
  });
});
