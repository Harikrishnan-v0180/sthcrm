'use client';

import { create } from 'zustand';
import { authApi } from '@/lib/api/client';
import type { LoginRequest, OtpVerifyRequest, UserResponse } from '@/lib/api/types';
import { AxiosError } from 'axios';
import type { ProblemDetail } from '@/lib/api/types';

interface AuthState {
  user: UserResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (data: LoginRequest) => Promise<UserResponse>;
  loginWithOtp: (data: OtpVerifyRequest) => Promise<UserResponse>;
  setUser: (user: UserResponse) => void;
  logout: () => void;
  hydrate: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (data: LoginRequest) => {
    set({ isLoading: true });
    try {
      const response = await authApi.login(data);
      const { accessToken, refreshToken, user } = response.data;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, isAuthenticated: true, isLoading: false });
      return user;
    } catch (error) {
      set({ isLoading: false });
      const axiosError = error as AxiosError<ProblemDetail>;
      const message = axiosError.response?.data?.detail || 'Login failed';
      throw new Error(message);
    }
  },

  loginWithOtp: async (data: OtpVerifyRequest) => {
    set({ isLoading: true });
    try {
      const response = await authApi.verifyOtp(data);
      const { accessToken, refreshToken, user } = response.data;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, isAuthenticated: true, isLoading: false });
      return user;
    } catch (error) {
      set({ isLoading: false });
      const axiosError = error as AxiosError<ProblemDetail>;
      const message = axiosError.response?.data?.detail || 'OTP verification failed';
      throw new Error(message);
    }
  },

  setUser: (user: UserResponse) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user, isAuthenticated: true });
  },

  logout: () => {
    authApi.logout().catch(() => { });
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    set({ user: null, isAuthenticated: false });
  },

  hydrate: () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('accessToken');
    const userStr = localStorage.getItem('user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as UserResponse;
        set({ user, isAuthenticated: true });
      } catch {
        set({ user: null, isAuthenticated: false });
      }
    }
  },
}));
