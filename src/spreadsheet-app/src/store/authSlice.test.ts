import { describe, expect, it } from 'vitest';
import reducer, { authActions } from './authSlice';
import type { User } from '../services/api';

const user: User = {
  id: 'user-1',
  name: 'Test User',
  email: 'test@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('authSlice', () => {
  it('starts without authenticated user', () => {
    const state = reducer(undefined, { type: 'unknown' });

    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
  });

  it('sets auth data and logs out', () => {
    const authenticated = reducer(
      undefined,
      authActions.setAuthFromMemory({ user, accessToken: 'access-token' }),
    );

    expect(authenticated.isAuthenticated).toBe(true);
    expect(authenticated.user?.id).toBe('user-1');

    const loggedOut = reducer(authenticated, authActions.logout());

    expect(loggedOut.isAuthenticated).toBe(false);
    expect(loggedOut.user).toBeNull();
  });
});
