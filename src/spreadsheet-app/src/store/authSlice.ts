import { createSlice } from '@reduxjs/toolkit';

interface MockUser {
  id: string;
  name: string;
  email: string;
}

interface AuthState {
  user: MockUser;
  isAuthenticated: boolean;
}

const initialState: AuthState = {
  user: {
    id: 'mock-user-1',
    name: 'Mock User',
    email: 'mock@example.com',
  },
  isAuthenticated: true,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {},
});

export default authSlice.reducer;
