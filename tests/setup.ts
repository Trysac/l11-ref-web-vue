import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/vue';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { resetDb } from '../mocks/db';
import { server } from '../mocks/node';
import { usePreferencesStore } from '../src/stores/preferences';
import { session } from '../src/stores/session';

// The app calls same-origin relative URLs ('/api/v1/...'); Node's fetch needs absolute ones.
const NativeRequest = globalThis.Request;
const abs = (u: string) => new URL(u, globalThis.location?.href ?? 'http://localhost/').href;
class RelativeRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(typeof input === 'string' ? abs(input) : input, init);
  }
}
globalThis.Request = RelativeRequest as typeof Request;
const nativeFetch = globalThis.fetch;
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
  nativeFetch(typeof input === 'string' ? abs(input) : input, init)) as typeof fetch;

// jsdom gaps: modal <dialog>, blob URLs and scrolling.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
URL.createObjectURL ??= () => 'blob:test';
URL.revokeObjectURL ??= () => undefined;
window.scrollTo = () => undefined;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetDb();
  session.clear();
  localStorage.clear();
  sessionStorage.clear();
  usePreferencesStore().reload();
});
afterAll(() => server.close());
