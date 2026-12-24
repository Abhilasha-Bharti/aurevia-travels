import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { authApi } from '../api/auth.api';
import { hasAccessToken, setAccessToken } from '@/lib/api-client';
import type { LoginInput } from '@aurevia/validation';
import { INTERNAL_ROLES, type AuthUser } from '@aurevia/shared-types';
import { castDraft } from 'immer';

const ADMIN_ACCESS_DENIED_MESSAGE = 'Admin portal access is restricted to authorized staff';
const ADMIN_RECOVERY_PAUSED_MESSAGE =
  'We are temporarily unable to verify your session. Please retry in a moment.';

export type AuthSessionStatus =
  | 'initializing'
  | 'authenticated'
  | 'unauthenticated'
  | 'recovery_error';

export type AuthFailureKind = 'unauthenticated' | 'recoverable';

export class AdminAuthRejectionError extends Error {
  constructor(message = ADMIN_ACCESS_DENIED_MESSAGE) {
    super(message);
    this.name = 'AdminAuthRejectionError';
  }
}

const RECOVERABLE_NETWORK_CODES = new Set([
  'ECONNABORTED',
  'ETIMEDOUT',
  'ERR_NETWORK',
  'ECONNRESET',
  'ENOTFOUND',
  'ECONNREFUSED',
]);

export function extractAdminAuthErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: unknown }).response;
    if (typeof response === 'object' && response !== null && 'status' in response) {
      const status = (response as { status?: unknown }).status;
      if (typeof status === 'number' && Number.isFinite(status)) {
        return status;
      }
    }
  }
  return undefined;
}

/**
 * Pure, fail-closed classifier for Admin session initialization/recovery errors.
 * Treats 401/403/404, malformed/unauthorized identities, and unknown failures as
 * `unauthenticated`; treats only 429, 500-599, network failures, and timeouts as `recoverable`.
 */
export function classifyAdminAuthError(error: unknown): AuthFailureKind {
  if (error instanceof AdminAuthRejectionError) {
    return 'unauthenticated';
  }

  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: unknown }).response;
    if (response !== undefined) {
      const status = extractAdminAuthErrorStatus(error);
      if (status === undefined) {
        return 'unauthenticated';
      }
      if (status === 429 || (status >= 500 && status <= 599)) {
        return 'recoverable';
      }
      return 'unauthenticated';
    }
  }

  if (typeof error === 'object' && error !== null) {
    const errObj = error as { code?: unknown; isAxiosError?: unknown; request?: unknown };
    if (typeof errObj.code === 'string' && RECOVERABLE_NETWORK_CODES.has(errObj.code)) {
      return 'recoverable';
    }
    if (errObj.isAxiosError === true || 'request' in errObj) {
      return 'recoverable';
    }
  }

  if (
    error instanceof Error &&
    !(error instanceof TypeError) &&
    !(error instanceof SyntaxError) &&
    !(error instanceof RangeError) &&
    !(error instanceof ReferenceError) &&
    /network error|timeout|failed to fetch|econn|offline|aborted/i.test(error.message)
  ) {
    return 'recoverable';
  }

  return 'unauthenticated';
}

function hasInternalAccess(user: AuthUser | null | undefined): user is AuthUser {
  return Boolean(
    user &&
      typeof user.id === 'string' &&
      user.id.length > 0 &&
      typeof user.email === 'string' &&
      user.email.length > 0 &&
      typeof user.role === 'string' &&
      (INTERNAL_ROLES as readonly string[]).includes(user.role),
  );
}

export interface AuthState {
  user: AuthUser | null;
  status?: AuthSessionStatus;
  recoveryError?: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isInitializing?: boolean;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  status: 'initializing',
  recoveryError: null,
  isAuthenticated: false,
  isInitialized: false,
  isInitializing: false,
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

interface AdminRecoveryRejection {
  kind: AuthFailureKind;
  message: string;
}

async function performAdminRefreshAndVerify(): Promise<
  { ok: true; user: AuthUser } | { ok: false; rejection: AdminRecoveryRejection }
> {
  try {
    const refreshResult = await authApi.refresh();
    if (!refreshResult || typeof refreshResult.accessToken !== 'string' || !refreshResult.accessToken) {
      throw new AdminAuthRejectionError('Invalid refresh response');
    }
    setAccessToken(refreshResult.accessToken);
  } catch (refreshError: unknown) {
    setAccessToken(null);
    const kind = classifyAdminAuthError(refreshError);
    return {
      ok: false,
      rejection: {
        kind,
        message: kind === 'recoverable' ? ADMIN_RECOVERY_PAUSED_MESSAGE : 'No active session',
      },
    };
  }

  try {
    const user = await authApi.getCurrentUser({ skipAuthRefresh: true });
    if (!hasInternalAccess(user)) {
      throw new AdminAuthRejectionError(ADMIN_ACCESS_DENIED_MESSAGE);
    }
    return { ok: true, user };
  } catch (meError: unknown) {
    const kind = classifyAdminAuthError(meError);
    if (kind === 'unauthenticated') {
      setAccessToken(null);
    }
    return {
      ok: false,
      rejection: {
        kind,
        message:
          kind === 'recoverable'
            ? ADMIN_RECOVERY_PAUSED_MESSAGE
            : meError instanceof AdminAuthRejectionError
              ? meError.message
              : 'No active session',
      },
    };
  }
}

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
    } catch (error: unknown) {
      const errResp =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { error?: { message?: string } } } }).response
          : undefined;
      return rejectWithValue(errResp?.data?.error?.message || 'Login failed');
    }
  },
);

export const logoutUser = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authApi.logout();
      setAccessToken(null);
    } catch (error: unknown) {
      // Even if logout fails on server, we should clear local state
      setAccessToken(null);
      const errResp =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { error?: { message?: string } } } }).response
          : undefined;
      return rejectWithValue(errResp?.data?.error?.message || 'Logout failed');
    }
  },
);

export const initAuth = createAsyncThunk<
  AuthUser,
  void,
  { state: { auth: AuthState }; rejectValue: AdminRecoveryRejection }
>(
  'auth/init',
  async (_, { rejectWithValue }) => {
    const result = await performAdminRefreshAndVerify();
    if (!result.ok) {
      return rejectWithValue(result.rejection);
    }
    return result.user;
  },
  {
    condition: (_arg, { getState }) => {
      const { auth } = getState();
      return !auth.isInitialized && !auth.isInitializing;
    },
  },
);

export const retryAuthVerification = createAsyncThunk<
  AuthUser,
  void,
  { state: { auth: AuthState }; rejectValue: AdminRecoveryRejection }
>(
  'auth/retryVerification',
  async (_, { rejectWithValue }) => {
    const tokenAvailable = typeof hasAccessToken === 'function' ? hasAccessToken() : false;

    if (tokenAvailable) {
      try {
        const user = await authApi.getCurrentUser({ skipAuthRefresh: true });
        if (!hasInternalAccess(user)) {
          throw new AdminAuthRejectionError(ADMIN_ACCESS_DENIED_MESSAGE);
        }
        return user;
      } catch (meError: unknown) {
        const status = extractAdminAuthErrorStatus(meError);
        const kind = classifyAdminAuthError(meError);

        if (status === 401) {
          // Existing in-memory token rejected as invalid/expired -> clear and refresh once below
          setAccessToken(null);
        } else if (kind === 'unauthenticated') {
          setAccessToken(null);
          return rejectWithValue({
            kind: 'unauthenticated',
            message:
              meError instanceof AdminAuthRejectionError
                ? meError.message
                : 'No active session',
          });
        } else {
          // Recoverable failure (429 / 5xx / network / timeout): keep acquired token intact
          return rejectWithValue({
            kind: 'recoverable',
            message: ADMIN_RECOVERY_PAUSED_MESSAGE,
          });
        }
      }
    }

    const result = await performAdminRefreshAndVerify();
    if (!result.ok) {
      return rejectWithValue(result.rejection);
    }
    return result.user;
  },
  {
    condition: (_arg, { getState }) => {
      const { auth } = getState();
      return !auth.isInitializing && selectAuthStatus(auth) === 'recovery_error';
    },
  },
);

function applyAdminVerificationFulfilled(state: AuthState, user: AuthUser) {
  state.status = 'authenticated';
  state.recoveryError = null;
  state.isLoading = false;
  state.isInitializing = false;
  state.isInitialized = true;
  state.isAuthenticated = true;
  state.user = castDraft(user);
}

function applyAdminVerificationRejected(
  state: AuthState,
  rejection: AdminRecoveryRejection | undefined,
) {
  state.isLoading = false;
  state.isInitializing = false;
  state.isInitialized = true;
  state.isAuthenticated = false;
  state.user = null;

  if (rejection?.kind === 'recoverable') {
    state.status = 'recovery_error';
    state.recoveryError = rejection.message;
  } else {
    state.status = 'unauthenticated';
    state.recoveryError = null;
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuth: (state) => {
      state.status = 'unauthenticated';
      state.recoveryError = null;
      state.user = null;
      state.isAuthenticated = false;
      state.isInitializing = false;
      state.isInitialized = true;
      state.error = null;
      setAccessToken(null);
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // initAuth
    builder.addCase(initAuth.pending, (state) => {
      state.status = 'initializing';
      state.recoveryError = null;
      state.isInitializing = true;
      state.isLoading = true;
    });
    builder.addCase(initAuth.fulfilled, (state, action: PayloadAction<AuthUser>) => {
      applyAdminVerificationFulfilled(state, action.payload);
    });
    builder.addCase(initAuth.rejected, (state, action) => {
      applyAdminVerificationRejected(state, action.payload);
    });

    // retryAuthVerification
    builder.addCase(retryAuthVerification.pending, (state) => {
      state.status = 'initializing';
      state.recoveryError = null;
      state.isInitializing = true;
      state.isLoading = true;
    });
    builder.addCase(retryAuthVerification.fulfilled, (state, action: PayloadAction<AuthUser>) => {
      applyAdminVerificationFulfilled(state, action.payload);
    });
    builder.addCase(retryAuthVerification.rejected, (state, action) => {
      applyAdminVerificationRejected(state, action.payload);
    });

    // loginUser
    builder.addCase(loginUser.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(loginUser.fulfilled, (state, action: PayloadAction<AuthUser>) => {
      state.status = 'authenticated';
      state.recoveryError = null;
      state.isLoading = false;
      state.isInitializing = false;
      state.isInitialized = true;
      state.isAuthenticated = true;
      state.user = castDraft(action.payload);
    });
    builder.addCase(loginUser.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // logoutUser
    builder.addCase(logoutUser.fulfilled, (state) => {
      state.status = 'unauthenticated';
      state.recoveryError = null;
      state.user = null;
      state.isAuthenticated = false;
    });
    builder.addCase(logoutUser.rejected, (state) => {
      // Force clear on failure too
      state.status = 'unauthenticated';
      state.recoveryError = null;
      state.user = null;
      state.isAuthenticated = false;
    });
  },
});

export const { clearAuth, clearError } = authSlice.actions;
export default authSlice.reducer;
