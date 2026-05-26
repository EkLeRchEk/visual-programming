import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { authService } from '../services/api';
import type { User } from '../services/api';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isAuthenticated: false,
  status: 'idle',
  error: null,
};

export const registerThunk = createAsyncThunk(
  'auth/register',
  async (dto: { name: string; email: string; password: string }) => authService.register(dto),
);

export const loginThunk = createAsyncThunk(
  'auth/login',
  async (dto: { email: string; password: string }) => authService.login(dto),
);

export const refreshSessionThunk = createAsyncThunk('auth/refreshSession', async () => authService.refresh());

export const updateProfileNameThunk = createAsyncThunk('auth/updateProfileName', async (name: string) =>
  authService.updateProfileName(name),
);

export const changePasswordThunk = createAsyncThunk(
  'auth/changePassword',
  async (dto: { currentPassword: string; newPassword: string }) => authService.changePassword(dto),
);

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      authService.logout();
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.status = 'idle';
      state.error = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
    setAuthFromMemory(state, action: PayloadAction<{ user: User; accessToken: string }>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.isAuthenticated = true;
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(registerThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.status = 'idle';
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })
      .addCase(registerThunk.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Не удалось зарегистрироваться';
        state.isAuthenticated = false;
      })
      .addCase(loginThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.status = 'idle';
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Не удалось войти';
        state.isAuthenticated = false;
      })
      .addCase(refreshSessionThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(refreshSessionThunk.fulfilled, (state, action) => {
        state.status = 'idle';
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })
      .addCase(refreshSessionThunk.rejected, (state) => {
        state.status = 'idle';
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
      })
      .addCase(updateProfileNameThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(updateProfileNameThunk.fulfilled, (state, action) => {
        state.status = 'idle';
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(updateProfileNameThunk.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Не удалось изменить имя';
      })
      .addCase(changePasswordThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(changePasswordThunk.fulfilled, (state) => {
        state.status = 'idle';
      })
      .addCase(changePasswordThunk.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Не удалось изменить пароль';
      });
  },
});

export const authActions = authSlice.actions;
export default authSlice.reducer;
