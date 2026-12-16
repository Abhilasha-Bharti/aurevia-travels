import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { authApi } from '../api/auth.api';
import { setAccessToken } from '@/lib/api-client';
import type { LoginInput } from '@aurevia/validation';
import { INTERNAL_ROLES, type AuthUser } from '@aurevia/shared-types';
import { castDraft } from 'immer';

const ADMIN_ACCESS_DENIED_MESSAGE = 'Admin portal access is restricted to authorized staff';

function hasInternalAccess(user: AuthUser): boolean {
  return (INTERNAL_ROLES as readonly string[]).includes(user.role);
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  isLoading: false,
  error: null,
};

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials: LoginInput, { rejectWithValue }) => {
    try {
      const { user, accessToken } = await authApi.login(credentials);
      if (!hasInternalAccess(user)) {
        setAccessToken(null);
        return rejectWithValue(ADMIN_ACCESS_DENIED_MESSAGE);
      }
      setAccessToken(accessToken);
      return user;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error?.message || 'Login failed');
    }
  }
);

export const logoutUser = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authApi.logout();
      setAccessToken(null);
    } catch (error: any) {
      // Even if logout fails on server, we should clear local state
      setAccessToken(null);
      return rejectWithValue(error.response?.data?.error?.message || 'Logout failed');
    }
  }
);

export const initAuth = createAsyncThunk(
  'auth/init',
  async (_, { rejectWithValue }) => {
    try {
      // 1. Attempt to refresh session via HTTP-only cookie
      const { accessToken } = await authApi.refresh();
      setAccessToken(accessToken);
      
      // 2. If refresh succeeds, fetch current user
      const user = await authApi.getCurrentUser();
      if (!hasInternalAccess(user)) {
        setAccessToken(null);
        return rejectWithValue(ADMIN_ACCESS_DENIED_MESSAGE);
      }
      return user;
    } catch (error: any) {
      // Clean up if initialization fails
      setAccessToken(null);
      return rejectWithValue('No active session');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuth: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.error = null;
      setAccessToken(null);
    },
    clearError: (state) => {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    // initAuth
    builder.addCase(initAuth.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(initAuth.fulfilled, (state, action: PayloadAction<AuthUser>) => {
      state.isLoading = false;
      state.isInitialized = true;
      state.isAuthenticated = true;
      state.user = castDraft(action.payload);
    });
    builder.addCase(initAuth.rejected, (state) => {
      state.isLoading = false;
      state.isInitialized = true;
      state.isAuthenticated = false;
      state.user = null;
    });

    // loginUser
    builder.addCase(loginUser.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(loginUser.fulfilled, (state, action: PayloadAction<AuthUser>) => {
      state.isLoading = false;
      state.isAuthenticated = true;
      state.user = castDraft(action.payload);
    });
    builder.addCase(loginUser.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // logoutUser
    builder.addCase(logoutUser.fulfilled, (state) => {
      state.user = null;
      state.isAuthenticated = false;
    });
    builder.addCase(logoutUser.rejected, (state) => {
      // Force clear on failure too
      state.user = null;
      state.isAuthenticated = false;
    });
  },
});

export const { clearAuth, clearError } = authSlice.actions;
export default authSlice.reducer;
