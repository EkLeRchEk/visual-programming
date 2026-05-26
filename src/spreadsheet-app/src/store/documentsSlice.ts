import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '../services/api';
import type { CreateDocumentDto, Document, SpreadsheetData, UpdateDocumentDto } from '../services/api';
import type { RootState } from './store';
import { uiActions } from './uiSlice';

interface DocumentsState {
  documents: Document[];
  activeDocument: Document | null;
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
}

const initialState: DocumentsState = {
  documents: [],
  activeDocument: null,
  status: 'idle',
  error: null,
};

export const fetchDocuments = createAsyncThunk('documents/fetchDocuments', async () => {
  return apiService.getDocuments();
});

export const createDocumentThunk = createAsyncThunk(
  'documents/createDocument',
  async (dto: CreateDocumentDto) => apiService.createDocument(dto),
);

export const updateDocumentThunk = createAsyncThunk(
  'documents/updateDocument',
  async ({ id, dto }: { id: string; dto: UpdateDocumentDto }) => apiService.updateDocument(id, dto),
);

export const deleteDocumentThunk = createAsyncThunk('documents/deleteDocument', async (id: string) => {
  await apiService.deleteDocument(id);
  return id;
});

export const duplicateDocumentThunk = createAsyncThunk('documents/duplicateDocument', async (id: string) => {
  return apiService.duplicateDocument(id);
});

export const saveActiveDocumentThunk = createAsyncThunk(
  'documents/saveActiveDocument',
  async (_, { getState, dispatch }) => {
    const state = getState() as RootState;
    const activeDocument = state.documents.activeDocument;

    if (!activeDocument) {
      return null;
    }

    dispatch(uiActions.setSaveStatus('saving'));

    try {
      const data: SpreadsheetData = {
        rows: state.spreadsheet.rows,
        cols: state.spreadsheet.cols,
        cells: state.spreadsheet.cells,
        columnWidths: state.spreadsheet.columnWidths,
        cellStyles: state.spreadsheet.cellStyles,
      };

      const savedDocument = await apiService.updateDocument(activeDocument.id, { data });
      dispatch(uiActions.setSaveStatus('saved'));
      dispatch(uiActions.setHasUnsavedChanges(false));
      return savedDocument;
    } catch (error) {
      dispatch(uiActions.setSaveStatus('error'));
      throw error;
    }
  },
);

export const documentsSlice = createSlice({
  name: 'documents',
  initialState,
  reducers: {
    setActiveDocument(state, action: PayloadAction<Document>) {
      state.activeDocument = action.payload;
    },
    clearActiveDocument(state) {
      state.activeDocument = null;
    },
    updateActiveDocumentData(state, action: PayloadAction<{ name?: string; data: SpreadsheetData }>) {
      if (state.activeDocument) {
        state.activeDocument = {
          ...state.activeDocument,
          name: action.payload.name ?? state.activeDocument.name,
          data: action.payload.data,
          updatedAt: new Date().toISOString(),
        };
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDocuments.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.status = 'idle';
        state.documents = action.payload;
      })
      .addCase(fetchDocuments.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Не удалось загрузить документы';
      })
      .addCase(createDocumentThunk.fulfilled, (state, action) => {
        state.documents = [action.payload, ...state.documents];
        state.activeDocument = action.payload;
      })
      .addCase(updateDocumentThunk.fulfilled, (state, action) => {
        state.documents = state.documents.map((documentItem) =>
          documentItem.id === action.payload.id ? action.payload : documentItem,
        );
        if (state.activeDocument?.id === action.payload.id) {
          state.activeDocument = action.payload;
        }
      })
      .addCase(deleteDocumentThunk.fulfilled, (state, action) => {
        state.documents = state.documents.filter((documentItem) => documentItem.id !== action.payload);
        if (state.activeDocument?.id === action.payload) {
          state.activeDocument = null;
        }
      })
      .addCase(duplicateDocumentThunk.fulfilled, (state, action) => {
        state.documents = [action.payload, ...state.documents];
      })
      .addCase(saveActiveDocumentThunk.fulfilled, (state, action) => {
        if (!action.payload) return;
        state.activeDocument = action.payload;
        state.documents = state.documents.map((documentItem) =>
          documentItem.id === action.payload?.id ? action.payload : documentItem,
        );
      });
  },
});

export const documentsActions = documentsSlice.actions;
export default documentsSlice.reducer;
