import { screen, waitFor } from '@testing-library/vue';
import { describe, expect, it } from 'vitest';
import seed from '../spec/seed-v1.json';
import { isLocalPath } from '../src/features/auth/redirect';
import { session } from '../src/stores/session';
import { renderAt } from './render';

const at = (path: string) => renderAt(path);

describe('next after login', () => {
  it('returns to the page that required a session', async () => {
    const { router, user } = at('/my-bookings');
    await screen.findByTestId('login-form');
    expect(router.currentRoute.value.query).toMatchObject({ next: '/my-bookings' });
    await user.type(screen.getByTestId('login-email'), 'emma@aforo.example');
    await user.type(screen.getByTestId('login-password'), seed.defaults.password);
    await user.click(screen.getByTestId('login-submit'));
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/my-bookings'));
  });

  it.each(['//evil.example/x', '/\\evil.example', 'https://evil.example'])(
    'ignores next=%s',
    async (next) => {
      expect(isLocalPath(next)).toBe(false);
      const { router, user } = at(`/login?next=${encodeURIComponent(next)}`);
      await user.type(await screen.findByTestId('login-email'), 'emma@aforo.example');
      await user.type(screen.getByTestId('login-password'), seed.defaults.password);
      await user.click(screen.getByTestId('login-submit'));
      await waitFor(() => expect(router.currentRoute.value.path).toBe('/agenda'));
    },
  );

  it('leaves signed-in pages when the session ends', async () => {
    session.set({
      accessToken: 'bogus',
      refreshToken: 'bogus',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: 'x', email: 'x@example.test', displayName: 'X', locale: 'en' },
    });
    const { router } = at('/my-bookings');
    await screen.findByTestId('login-form');
    expect(router.currentRoute.value.path).toBe('/login');
  });
});
