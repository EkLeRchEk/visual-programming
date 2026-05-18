import { describe, expect, it } from 'vitest';
import reducer from './authSlice';

describe('authSlice', () => {
  it('contains a mock user', () => {
    const state = reducer(undefined, { type: 'unknown' });

    expect(state.isAuthenticated).toBe(true);
    expect(state.user.id).toBe('mock-user-1');
  });
});
