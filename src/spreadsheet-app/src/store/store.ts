import { configureStore } from '@reduxjs/toolkit';
import type { Middleware } from '@reduxjs/toolkit';
import spreadsheetReducer from './spreadsheetSlice';
import documentsReducer, { saveActiveDocumentThunk } from './documentsSlice';
import uiReducer, { uiActions } from './uiSlice';
import authReducer from './authSlice';

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

const autoSaveMiddleware: Middleware = (storeApi) => (next) => (action) => {
  const result = next(action);

  if (typeof action === 'object' && action !== null && 'type' in action) {
    const type = String(action.type);
    const shouldAutoSave =
      type === 'spreadsheet/updateCell' ||
      type === 'spreadsheet/updateSelectedCellFromFormula' ||
      type === 'spreadsheet/setColumnWidth' ||
      type === 'spreadsheet/addRow' ||
      type === 'spreadsheet/deleteRow' ||
      type === 'spreadsheet/addColumn' ||
      type === 'spreadsheet/deleteColumn' ||
      type === 'spreadsheet/importSpreadsheetData' ||
      type === 'spreadsheet/undo' ||
      type === 'spreadsheet/redo';

    if (shouldAutoSave) {
      storeApi.dispatch(uiActions.setHasUnsavedChanges(true));
      const state = storeApi.getState() as RootState;

      if (state.documents.activeDocument) {
        storeApi.dispatch(uiActions.setSaveStatus('saving'));

        if (autoSaveTimer) {
          clearTimeout(autoSaveTimer);
        }

        autoSaveTimer = setTimeout(() => {
          void (storeApi.dispatch as AppDispatch)(saveActiveDocumentThunk());
        }, 500);
      }
    }
  }

  return result;
};

export const store = configureStore({
  reducer: {
    spreadsheet: spreadsheetReducer,
    documents: documentsReducer,
    ui: uiReducer,
    auth: authReducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(autoSaveMiddleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
