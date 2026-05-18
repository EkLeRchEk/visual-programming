import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export type SaveStatus = 'saving' | 'saved' | 'error' | null;

interface UiState {
  showDashboard: boolean;
  showCreateModal: boolean;
  saveStatus: SaveStatus;
  hasUnsavedChanges: boolean;
}

const initialState: UiState = {
  showDashboard: true,
  showCreateModal: false,
  saveStatus: null,
  hasUnsavedChanges: false,
};

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setShowDashboard(state, action: PayloadAction<boolean>) {
      state.showDashboard = action.payload;
    },
    setShowCreateModal(state, action: PayloadAction<boolean>) {
      state.showCreateModal = action.payload;
    },
    setSaveStatus(state, action: PayloadAction<SaveStatus>) {
      state.saveStatus = action.payload;
    },
    setHasUnsavedChanges(state, action: PayloadAction<boolean>) {
      state.hasUnsavedChanges = action.payload;
    },
  },
});

export const uiActions = uiSlice.actions;
export default uiSlice.reducer;
