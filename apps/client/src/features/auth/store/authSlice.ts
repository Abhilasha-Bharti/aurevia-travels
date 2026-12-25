import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { authApi, type AuthResponse, type RefreshResponse } from '@/features/auth/api/auth.api';
import { resetUnauthorizedNotification } from '@/lib/api-client';
import {
  AuthRejectionError,
  classifyAuthError,
  extractAuthErrorStatus,
  type AuthFailureKind,
} from '@/features/auth/utils/auth-errors';
import { UserRole, type AuthUser } from '@aurevia/shared-types';

// ─── State ─────────────────────────────────────────────────

export type AuthSessionStatus =
  | 'initializing'
  | 'authenticated'
  | 'unauthenticated'
  | 'recovery_error';

export interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  status?: AuthSessionStatus;
  recoveryError?: string | null;
  isAuthenticated: boolean;
  isInitialized?: boolean;
  isInitializing?: boolean;
  isRetrying?: boolean;
  isLoading: boolean;
  error: string | null;
}

const RECOVERY_PAUSED_MESSAGE =
  'We are temporarily unable to verify your session. Please retry in a moment.';

const initialState: AuthState = {
  user: null,
  accessToken: null,
  status: 'initializing',
  recoveryError: null,
  isAuthenticated: false,
  isInitialized: false,
  isInitializing: false,
  isRetrying: false,
  isLoading: false,
  error: null,
};

export function selectAuthStatus(auth: AuthState): AuthSessionStatus {
  if (auth.status) {
    return auth.status;
  }
  if (!auth.isInitialized || auth.isInitializing) {
    return 'initializing';
  }
  if (auth.isAuthenticated && auth.user) {
    return 'authenticated';
  }
  return 'unauthenticated';
}

interface SessionRecoveryRejection {
  kind: AuthFailureKind;
  accessToken: string | null;
  message: string | null;
}

function assertCustomerIdentity(user: AuthUser): void {
  if (user.role !== UserRole.CUSTOMER) {
    throw new AuthRejectionError('Client portal access is restricted to customer accounts');
  }
}

async function performRefreshAndVerify(): Promise<
  { ok: true; data: AuthResponse } | { ok: false; rejection: SessionRecoveryRejection }
> {
  let acquiredToken: string | null = null;
  try {
    const { accessToken } = await authApi.refresh();
    acquiredToken = accessToken;
  } catch (refreshError: unknown) {
    const kind = classifyAuthError(refreshError);
    return {
      ok: false,
      rejection: {
        kind,
        accessToken: null,
        message: kind === 'recoverable' ? RECOVERY_PAUSED_MESSAGE : 'No active session',
      },
    };
  }

  try {
    const user = await authApi.me(acquiredToken, { skipAuthRefresh: true });
    assertCustomerIdentity(user);
    return { ok: true, data: { user, accessToken: acquiredToken } };
  } catch (meError: unknown) {
    const kind = classifyAuthError(meError);
    return {
      ok: false,
      rejection: {
        kind,
        accessToken: kind === 'recoverable' ? acquiredToken : null,
        message: kind === 'recoverable' ? RECOVERY_PAUSED_MESSAGE : 'No active session',
      },
    };
  }
}

function extractThunkError(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const resp = (error as { response?: unknown }).response;
    if (typeof resp === 'object' && resp !== null && 'data' in resp) {
      const data = (resp as { data?: unknown }).data;
      if (typeof data === 'object' && data !== null && 'error' in data) {
        const errObj = (data as { error?: unknown }).error;
        if (typeof errObj === 'object' && errObj !== null && 'message' in errObj) {
          const msg = (errObj as { message?: unknown }).message;
          if (typeof msg === 'string' && msg.trim().length > 0) {
            return msg;
          }
        }
      }
    }
  }
  return fallback;
}

function toDraftUser(user: AuthUser) {
  return {
    ...user,
    permissions: [...(user.permissions ?? [])],
  };
}

// ─── Async Thunks ──────────────────────────────────────────

export const initAuth = createAsyncThunk<
  AuthResponse,
  void,
  { state: { auth: AuthState }; rejectValue: SessionRecoveryRejection }
>(
  'auth/init',
  async (_, { rejectWithValue }) => {
    const result = await performRefreshAndVerify();
    if (!result.ok) {
      return rejectWithValue(result.rejection);
    }
    return result.data;
  },
  {
    condition: (_arg, { getState }) => {
      const { auth } = getState();
      return !auth.isInitialized && !auth.isInitializing;
    },
  },
);

export const retryAuthVerification = createAsyncThunk<
  AuthResponse,
  void,
  { state: { auth: AuthState }; rejectValue: SessionRecoveryRejection }
>(
  'auth/retryVerification',
  async (_, { getState, rejectWithValue }) => {
    const existingToken = getState().auth.accessToken;

    if (existingToken) {
      try {
        const user = await authApi.me(existingToken, { skipAuthRefresh: true });
        assertCustomerIdentity(user);
        return { user, accessToken: existingToken };
      } catch (meError: unknown) {
        const status = extractAuthErrorStatus(meError);
        const kind = classifyAuthError(meError);

        if (status !== 401) {
          return rejectWithValue({
            kind,
            accessToken: kind === 'recoverable' ? existingToken : null,
            message: kind === 'recoverable' ? RECOVERY_PAUSED_MESSAGE : 'Session expired',
          });
        }
        // Existing token returned 401: fall through to perform exactly one refresh + /me attempt
      }
    }

    const result = await performRefreshAndVerify();
    if (!result.ok) {
      return rejectWithValue(result.rejection);
    }
    return result.data;
  },
  {
    condition: (_arg, { getState }) => {
      const { auth } = getState();
      return !auth.isInitializing && !auth.isRetrying && selectAuthStatus(auth) === 'recovery_error';
    },
  },
);

export const loginUser = createAsyncThunk<
  AuthResponse,
  { email: string; password: string; rememberMe?: boolean },
  { rejectValue: string }
>('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    return await authApi.login({
      email: credentials.email,
      password: credentials.password,
      rememberMe: credentials.rememberMe ?? false,
    });
  } catch (error: unknown) {
    return rejectWithValue(extractThunkError(error, 'Login failed'));
  }
});

export const registerUser = createAsyncThunk<
  AuthResponse,
  { email: string; password: string; firstName: string; lastName: string; phone?: string },
  { rejectValue: string }
>('auth/register', async (data, { rejectWithValue }) => {
  try {
    return await authApi.register(data);
  } catch (error: unknown) {
    return rejectWithValue(extractThunkError(error, 'Registration failed'));
  }
});

export const logoutUser = createAsyncThunk<void, void, { rejectValue: string }>(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authApi.logout();
    } catch {
      return rejectWithValue('Logout failed');
    }
  },
);

export const refreshAccessToken = createAsyncThunk<
  RefreshResponse,
  void,
  { rejectValue: string }
>('auth/refresh', async (_, { rejectWithValue }) => {
  try {
    return await authApi.refresh();
  } catch {
    return rejectWithValue('Session expired');
  }
});

// ─── Slice ─────────────────────────────────────────────────

function applyVerificationFulfilled(state: AuthState, payload: AuthResponse) {
  state.status = 'authenticated';
  state.recoveryError = null;
  state.isInitializing = false;
  state.isRetrying = false;
  state.isInitialized = true;
  state.isAuthenticated = true;
  state.user = toDraftUser(payload.user);
  state.accessToken = payload.accessToken;
  state.error = null;
  resetUnauthorizedNotification();
}

function applyVerificationRejected(
  state: AuthState,
  rejection: SessionRecoveryRejection | undefined,
) {
  state.isInitializing = false;
  state.isRetrying = false;
  state.isInitialized = true;
  state.isAuthenticated = false;
  state.user = null;

  if (rejection?.kind === 'recoverable') {
    state.status = 'recovery_error';
    state.accessToken = rejection.accessToken;
    state.recoveryError = rejection.message ?? RECOVERY_PAUSED_MESSAGE;
  } else {
    state.status = 'unauthenticated';
    state.accessToken = null;
    state.recoveryError = null;
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearAuth(state) {
      state.status = 'unauthenticated';
      state.recoveryError = null;
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.isInitializing = false;
      state.isRetrying = false;
      state.isInitialized = true;
      state.error = null;
    },
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
      resetUnauthorizedNotification();
    },
  },
  extraReducers: (builder) => {
    // Init session restoration
    builder
      .addCase(initAuth.pending, (state) => {
        state.status = 'initializing';
        state.isInitializing = true;
        state.isRetrying = false;
        state.recoveryError = null;
      })
      .addCase(initAuth.fulfilled, (state, action) => {
        applyVerificationFulfilled(state, action.payload);
      })
      .addCase(initAuth.rejected, (state, action) => {
        applyVerificationRejected(state, action.payload);
      });

    // Explicit recovery retry — keep status in recovery_error so UI stays mounted without PageLoader flash
    builder
      .addCase(retryAuthVerification.pending, (state) => {
        state.status = 'recovery_error';
        state.isInitializing = true;
        state.isRetrying = true;
        state.recoveryError = null;
      })
      .addCase(retryAuthVerification.fulfilled, (state, action) => {
        applyVerificationFulfilled(state, action.payload);
      })
      .addCase(retryAuthVerification.rejected, (state, action) => {
        applyVerificationRejected(state, action.payload);
      });

    // Login
    builder
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.recoveryError = null;
        state.isLoading = false;
        state.isInitialized = true;
        state.isInitializing = false;
        state.isRetrying = false;
        state.isAuthenticated = true;
        state.user = toDraftUser(action.payload.user);
        state.accessToken = action.payload.accessToken;
        resetUnauthorizedNotification();
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload ?? 'Login failed';
      });

    // Register
    builder
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.recoveryError = null;
        state.isLoading = false;
        state.isInitialized = true;
        state.isInitializing = false;
        state.isRetrying = false;
        state.isAuthenticated = true;
        state.user = toDraftUser(action.payload.user);
        state.accessToken = action.payload.accessToken;
        resetUnauthorizedNotification();
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload ?? 'Registration failed';
      });

    // Logout — always wipe local auth state even when API call fails
    builder
      .addCase(logoutUser.fulfilled, (state) => {
        state.status = 'unauthenticated';
        state.recoveryError = null;
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.isRetrying = false;
        state.error = null;
      })
      .addCase(logoutUser.rejected, (state) => {
        state.status = 'unauthenticated';
        state.recoveryError = null;
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.isRetrying = false;
        state.error = null;
      });

    // Refresh
    builder
      .addCase(refreshAccessToken.fulfilled, (state, action) => {
        state.accessToken = action.payload.accessToken;
        // Token alone must never grant authenticated UI access without verified customer identity
        if (state.user) {
          state.status = 'authenticated';
          state.isAuthenticated = true;
        } else {
          state.isAuthenticated = false;
        }
        resetUnauthorizedNotification();
      })
      .addCase(refreshAccessToken.rejected, (state) => {
        state.status = 'unauthenticated';
        state.recoveryError = null;
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.isRetrying = false;
      });
  },
});

export const { clearError, clearAuth, setAccessToken } = authSlice.actions;
export default authSlice.reducer;
