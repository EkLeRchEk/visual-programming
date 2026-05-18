import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { CellMap, CellValue, SpreadsheetData } from '../services/api';
import { getColumnLetter } from '../utils/exportImport';

export interface CellPosition {
  row: number;
  col: number;
}

export interface SelectionRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

interface SpreadsheetSnapshot {
  rows: number;
  cols: number;
  cells: CellMap;
  columnWidths: Record<number, number>;
}

export interface SpreadsheetState extends SpreadsheetSnapshot {
  selectedCell: CellPosition;
  selectionRange: SelectionRange;
  isSelecting: boolean;
  formulaValue: string;
  past: SpreadsheetSnapshot[];
  future: SpreadsheetSnapshot[];
}

const createSnapshot = (state: SpreadsheetState): SpreadsheetSnapshot => ({
  rows: state.rows,
  cols: state.cols,
  cells: { ...state.cells },
  columnWidths: { ...state.columnWidths },
});

const pushHistory = (state: SpreadsheetState) => {
  state.past.push(createSnapshot(state));
  state.future = [];
};

const getCellId = (row: number, col: number) => `${getColumnLetter(col)}${row + 1}`;

const columnLetterToNumber = (letter: string): number =>
  letter
    .toUpperCase()
    .split('')
    .reduce((result, char) => result * 26 + char.charCodeAt(0) - 64, 0) - 1;

const initialState: SpreadsheetState = {
  rows: 100,
  cols: 26,
  cells: {},
  columnWidths: {},
  selectedCell: { row: 0, col: 0 },
  selectionRange: { startRow: 0, startCol: 0, endRow: 0, endCol: 0 },
  isSelecting: false,
  formulaValue: '',
  past: [],
  future: [],
};

export const spreadsheetSlice = createSlice({
  name: 'spreadsheet',
  initialState,
  reducers: {
    loadSpreadsheetData(state, action: PayloadAction<SpreadsheetData>) {
      state.rows = action.payload.rows;
      state.cols = action.payload.cols;
      state.cells = action.payload.cells;
      state.columnWidths = action.payload.columnWidths || {};
      state.selectedCell = { row: 0, col: 0 };
      state.selectionRange = { startRow: 0, startCol: 0, endRow: 0, endCol: 0 };
      state.formulaValue = '';
      state.isSelecting = false;
      state.past = [];
      state.future = [];
    },
    importSpreadsheetData(state, action: PayloadAction<SpreadsheetData>) {
      pushHistory(state);
      state.rows = action.payload.rows;
      state.cols = action.payload.cols;
      state.cells = action.payload.cells;
      state.columnWidths = action.payload.columnWidths || {};
    },
    setSelectedCell(state, action: PayloadAction<CellPosition>) {
      state.selectedCell = action.payload;
    },
    setSelectionRange(state, action: PayloadAction<SelectionRange>) {
      state.selectionRange = action.payload;
    },
    updateSelectionEnd(state, action: PayloadAction<CellPosition>) {
      state.selectionRange.endRow = action.payload.row;
      state.selectionRange.endCol = action.payload.col;
    },
    setIsSelecting(state, action: PayloadAction<boolean>) {
      state.isSelecting = action.payload;
    },
    setFormulaValue(state, action: PayloadAction<string>) {
      state.formulaValue = action.payload;
    },
    updateCell(state, action: PayloadAction<{ row: number; col: number; value: CellValue }>) {
      pushHistory(state);
      const cellId = getCellId(action.payload.row, action.payload.col);
      state.cells[cellId] = action.payload.value;
      if (state.selectedCell.row === action.payload.row && state.selectedCell.col === action.payload.col) {
        state.formulaValue = String(action.payload.value);
      }
    },
    updateSelectedCellFromFormula(state, action: PayloadAction<string>) {
      pushHistory(state);
      const cellId = getCellId(state.selectedCell.row, state.selectedCell.col);
      state.cells[cellId] = action.payload;
      state.formulaValue = action.payload;
    },
    setColumnWidth(state, action: PayloadAction<{ col: number; width: number }>) {
      pushHistory(state);
      state.columnWidths[action.payload.col] = action.payload.width;
    },
    addRow(state, action: PayloadAction<number>) {
      pushHistory(state);
      const targetRow = action.payload;
      const newCells = { ...state.cells };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colLetter = match[1];
          const rowNum = Number(match[2]);
          if (rowNum >= targetRow + 1) {
            newCells[`${colLetter}${rowNum + 1}`] = value;
            delete newCells[cellId];
          }
        }
      }
      state.rows += 1;
      state.cells = newCells;
    },
    deleteRow(state, action: PayloadAction<number>) {
      if (state.rows <= 1) return;
      pushHistory(state);
      const targetRow = action.payload;
      const newCells = { ...state.cells };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colLetter = match[1];
          const rowNum = Number(match[2]);
          if (rowNum === targetRow + 1) {
            delete newCells[cellId];
          } else if (rowNum > targetRow + 1) {
            newCells[`${colLetter}${rowNum - 1}`] = value;
            delete newCells[cellId];
          }
        }
      }
      state.rows -= 1;
      state.cells = newCells;
    },
    addColumn(state, action: PayloadAction<number>) {
      pushHistory(state);
      const targetCol = action.payload;
      const newCells = { ...state.cells };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colNum = columnLetterToNumber(match[1]);
          if (colNum >= targetCol) {
            const newCellId = `${getColumnLetter(colNum + 1)}${match[2]}`;
            newCells[newCellId] = value;
            delete newCells[cellId];
          }
        }
      }
      state.cols += 1;
      state.cells = newCells;
    },
    deleteColumn(state, action: PayloadAction<number>) {
      if (state.cols <= 1) return;
      pushHistory(state);
      const targetCol = action.payload;
      const newCells = { ...state.cells };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colNum = columnLetterToNumber(match[1]);
          if (colNum === targetCol) {
            delete newCells[cellId];
          } else if (colNum > targetCol) {
            const newCellId = `${getColumnLetter(colNum - 1)}${match[2]}`;
            newCells[newCellId] = value;
            delete newCells[cellId];
          }
        }
      }
      state.cols -= 1;
      state.cells = newCells;
    },
    undo(state) {
      const previous = state.past.pop();
      if (!previous) return;
      state.future.push(createSnapshot(state));
      state.rows = previous.rows;
      state.cols = previous.cols;
      state.cells = previous.cells;
      state.columnWidths = previous.columnWidths;
    },
    redo(state) {
      const next = state.future.pop();
      if (!next) return;
      state.past.push(createSnapshot(state));
      state.rows = next.rows;
      state.cols = next.cols;
      state.cells = next.cells;
      state.columnWidths = next.columnWidths;
    },
  },
});

export const spreadsheetActions = spreadsheetSlice.actions;
export default spreadsheetSlice.reducer;
