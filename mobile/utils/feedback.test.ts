import { afterAll, expect, test } from 'bun:test';
import { feedbackMailUrl, submitFeedback, type Feedback } from './feedback';

const feedback: Feedback = {
  type: 'lyrics',
  message: 'ቁ. 2 "ጸጋ" & more?\nline two',
  hymnNumber: '65',
  appVersion: '1.0.3',
  device: 'Android 16, Pixel 8',
};

let received: unknown;
const server = Bun.serve({
  port: 0,
  async fetch(request) {
    switch (new URL(request.url).pathname) {
      case '/ok':
        received = await request.json();
        return Response.json({ ok: true });
      case '/page':
        return new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } });
      case '/redirect':
        return Response.redirect('/page', 307);
      case '/slow':
        await Bun.sleep(400);
        return Response.json({ ok: true });
      default:
        return Response.json({ ok: false }, { status: 503 });
    }
  },
});
afterAll(() => server.stop(true));
const send = (path: string) => submitFeedback(feedback, { url: new URL(path, server.url).href, timeoutMs: 150 });

test('sends the whole message', async () => {
  expect(await send('/ok')).toBe(true);
  expect(received).toEqual(feedback);
});

test('anything but a confirmed delivery counts as not sent', async () => {
  for (const path of ['/page', '/redirect', '/slow', '/unavailable']) expect(await send(path)).toBe(false);
  expect(await submitFeedback(feedback, { url: 'http://127.0.0.1:1' })).toBe(false);
});

test('email draft keeps Amharic, symbols and line breaks', () => {
  const url = new URL(feedbackMailUrl(feedback));
  expect(url.pathname).toBe('support@mesgana.com');
  expect(url.searchParams.get('subject')).toBe('Mesgana feedback: Wrong lyrics (hymn 65)');
  expect(url.searchParams.get('body')).toStartWith(feedback.message);
  expect(url.searchParams.get('body')).toContain('Android 16, Pixel 8');
  expect(url.searchParams.get('body')).not.toContain('Contact');
});

test('email draft includes the phone number or email the user typed', () => {
  const url = new URL(feedbackMailUrl({ ...feedback, contact: '+251 911 000000' }));
  expect(url.searchParams.get('body')).toContain('Contact: +251 911 000000\nApp version');
});
