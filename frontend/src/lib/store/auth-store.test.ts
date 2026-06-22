import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosResponse } from 'axios';

// Mock the API client BEFORE importing the store (vitest hoists vi.mock).
// The store calls authApi.login / verifyOtp / logout on the imported module.
vi.mock('@/lib/api/client', () => ({
  authApi: {
    login: vi.fn(),
    verifyOtp: vi.fn(),
    logout: vi.fn(),
  },
}));

import { useAuthStore } from './auth-store';
import { authApi } from '@/lib/api/client';
import type { UserResponse } from '@/lib/api/types';

const SAMPLE_USER: UserResponse = {
  id: 'u-1',
  tenantId: 't-1',
  email: 'rep@sth.in',
  phone: '+919876500000',
  fullName: 'Sales Rep',
  role: 'SALES_EXECUTIVE',
  status: 'active',
  teamId: null,
  designation: null,
  mustChangePassword: false,
  createdAt: '2026-06-15T10:00:00Z',
} as unknown as UserResponse;

function mockResponse<T>(data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config: { headers: new AxiosHeaders() } as never,
  };
}

describe('useAuthStore', () => {
  beforeEach(() => {
    // Reset persisted localStorage + the zustand store between tests so
    // earlier flows don't leak state.
    localStorage.clear();
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
    vi.clearAllMocks();
  });

  // =========================================================
  // Initial state — defaults match the SSR-safe shape
  // =========================================================
  it('starts unauthenticated with no user and not loading', () => {
    const s = useAuthStore.getState();
    expect(s.user).toBeNull();
    expect(s.isAuthenticated).toBe(false);
    expect(s.isLoading).toBe(false);
  });

  // =========================================================
  // login() — happy path persists tokens + user
  // =========================================================
  it('login() stores tokens + user and flips isAuthenticated', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce(
      mockResponse({
        accessToken: 'access-123',
        refreshToken: 'refresh-456',
        expiresAt: '2026-06-16T11:00:00Z',
        user: SAMPLE_USER,
      }),
    );

    const returned = await useAuthStore
      .getState()
      .login({ phone: '+919876500000', password: 'pw', tenantCode: 'sth' } as never);

    expect(returned).toEqual(SAMPLE_USER);
    expect(localStorage.getItem('accessToken')).toBe('access-123');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-456');
    expect(JSON.parse(localStorage.getItem('user')!)).toEqual(SAMPLE_USER);

    const s = useAuthStore.getState();
    expect(s.user).toEqual(SAMPLE_USER);
    expect(s.isAuthenticated).toBe(true);
    expect(s.isLoading).toBe(false);
  });

  // =========================================================
  // login() — error path surfaces ProblemDetail.detail
  // =========================================================
  it('login() throws ProblemDetail.detail and resets isLoading', async () => {
    const err = new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: {
          title: 'Authentication Error',
          detail: 'Invalid phone or password',
          status: 401,
        },
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() } as never,
      } as AxiosResponse,
    );
    vi.mocked(authApi.login).mockRejectedValueOnce(err);

    await expect(
      useAuthStore
        .getState()
        .login({ phone: '+919876500000', password: 'wrong', tenantCode: 'sth' } as never),
    ).rejects.toThrow('Invalid phone or password');

    // State should be cleared of any in-flight loading flag so the login
    // button re-enables after a rejected attempt.
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  // =========================================================
  // login() — falls back to "Login failed" when no ProblemDetail
  // =========================================================
  it('login() uses default message when error has no ProblemDetail', async () => {
    vi.mocked(authApi.login).mockRejectedValueOnce(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    );

    await expect(
      useAuthStore
        .getState()
        .login({ phone: '+919876500000', password: 'pw', tenantCode: 'sth' } as never),
    ).rejects.toThrow('Login failed');
  });

  // =========================================================
  // loginWithOtp() — same shape, distinct default error message
  // =========================================================
  it('loginWithOtp() persists tokens on success', async () => {
    vi.mocked(authApi.verifyOtp).mockResolvedValueOnce(
      mockResponse({
        accessToken: 'otp-access',
        refreshToken: 'otp-refresh',
        expiresAt: '2026-06-16T11:00:00Z',
        user: SAMPLE_USER,
      }),
    );

    await useAuthStore
      .getState()
      .loginWithOtp({ phone: '+919876500000', otp: '123456', tenantCode: 'sth' } as never);

    expect(localStorage.getItem('accessToken')).toBe('otp-access');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('loginWithOtp() surfaces "OTP verification failed" when ProblemDetail missing', async () => {
    vi.mocked(authApi.verifyOtp).mockRejectedValueOnce(
      new AxiosError('boom', 'ERR_NETWORK'),
    );

    await expect(
      useAuthStore
        .getState()
        .loginWithOtp({ phone: '+919876500000', otp: '000000', tenantCode: 'sth' } as never),
    ).rejects.toThrow('OTP verification failed');
  });

  // =========================================================
  // setUser() — used after profile edits to sync the cached copy
  // =========================================================
  it('setUser() updates store + localStorage without touching tokens', () => {
    localStorage.setItem('accessToken', 'pre-existing');
    useAuthStore.getState().setUser(SAMPLE_USER);

    expect(useAuthStore.getState().user).toEqual(SAMPLE_USER);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(JSON.parse(localStorage.getItem('user')!)).toEqual(SAMPLE_USER);
    // Tokens must survive — setUser is for profile sync, not re-login.
    expect(localStorage.getItem('accessToken')).toBe('pre-existing');
  });

  // =========================================================
  // logout() — clears everything and fires backend logout async
  // =========================================================
  it('logout() clears state, localStorage, and pings the backend', () => {
    vi.mocked(authApi.logout).mockResolvedValueOnce(mockResponse({ message: 'ok' }));
    localStorage.setItem('accessToken', 'access-xyz');
    localStorage.setItem('refreshToken', 'refresh-xyz');
    localStorage.setItem('user', JSON.stringify(SAMPLE_USER));
    useAuthStore.setState({ user: SAMPLE_USER, isAuthenticated: true });

    useAuthStore.getState().logout();

    expect(authApi.logout).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  // =========================================================
  // logout() swallows backend errors — local cleanup must run anyway
  // =========================================================
  it('logout() still clears local state if the backend call rejects', () => {
    vi.mocked(authApi.logout).mockRejectedValueOnce(new Error('network down'));
    localStorage.setItem('accessToken', 'access-xyz');
    useAuthStore.setState({ user: SAMPLE_USER, isAuthenticated: true });

    expect(() => useAuthStore.getState().logout()).not.toThrow();
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  // =========================================================
  // hydrate() — page load with valid token rehydrates the session
  // =========================================================
  it('hydrate() restores user when accessToken + user are present', () => {
    localStorage.setItem('accessToken', 'cached-token');
    localStorage.setItem('user', JSON.stringify(SAMPLE_USER));

    useAuthStore.getState().hydrate();

    expect(useAuthStore.getState().user).toEqual(SAMPLE_USER);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  // =========================================================
  // hydrate() — corrupt user JSON leaves the store unauthenticated
  // =========================================================
  it('hydrate() handles corrupt user JSON without throwing', () => {
    localStorage.setItem('accessToken', 'cached-token');
    localStorage.setItem('user', '{not-valid-json');

    expect(() => useAuthStore.getState().hydrate()).not.toThrow();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  // =========================================================
  // hydrate() — no token → no-op (stays unauth)
  // =========================================================
  it('hydrate() is a no-op when nothing is cached', () => {
    useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
