import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { CellMap, CellStylesMap, CellStyle, CellValue, NumberFormat, SpreadsheetData } from '../services/api';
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

interface ClipboardData {
  rows: number;
  cols: number;
  cells: CellMap;
  cellStyles: CellStylesMap;
}

interface SpreadsheetSnapshot {
  rows: number;
  cols: number;
  cells: CellMap;
  columnWidths: Record<number, number>;
  cellStyles: CellStylesMap;
}

export interface SpreadsheetState extends SpreadsheetSnapshot {
  selectedCell: CellPosition;
  selectionRange: SelectionRange;
  isSelecting: boolean;
  formulaValue: string;
  clipboard: ClipboardData | null;
  past: SpreadsheetSnapshot[];
  future: SpreadsheetSnapshot[];
}

const createSnapshot = (state: SpreadsheetState): SpreadsheetSnapshot => ({
  rows: state.rows,
  cols: state.cols,
  cells: { ...state.cells },
  columnWidths: { ...state.columnWidths },
  cellStyles: { ...state.cellStyles },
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

const getNormalizedRange = (range: SelectionRange) => ({
  startRow: Math.min(range.startRow, range.endRow),
  endRow: Math.max(range.startRow, range.endRow),
  startCol: Math.min(range.startCol, range.endCol),
  endCol: Math.max(range.startCol, range.endCol),
});

const forEachCellInRange = (range: SelectionRange, callback: (row: number, col: number, cellId: string) => void) => {
  const normalized = getNormalizedRange(range);

  for (let row = normalized.startRow; row <= normalized.endRow; row += 1) {
    for (let col = normalized.startCol; col <= normalized.endCol; col += 1) {
      callback(row, col, getCellId(row, col));
    }
  }
};

const initialState: SpreadsheetState = {
  rows: 100,
  cols: 26,
  cells: {},
  columnWidths: {},
  cellStyles: {},
  selectedCell: { row: 0, col: 0 },
  selectionRange: { startRow: 0, startCol: 0, endRow: 0, endCol: 0 },
  isSelecting: false,
  formulaValue: '',
  clipboard: null,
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
      state.cellStyles = action.payload.cellStyles || {};
      state.selectedCell = { row: 0, col: 0 };
      state.selectionRange = { startRow: 0, startCol: 0, endRow: 0, endCol: 0 };
      state.formulaValue = '';
      state.isSelecting = false;
      state.clipboard = null;
      state.past = [];
      state.future = [];
    },
    importSpreadsheetData(state, action: PayloadAction<SpreadsheetData>) {
      pushHistory(state);
      state.rows = action.payload.rows;
      state.cols = action.payload.cols;
      state.cells = action.payload.cells;
      state.columnWidths = action.payload.columnWidths || {};
      state.cellStyles = action.payload.cellStyles || {};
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
    clearSelectedRange(state) {
      pushHistory(state);
      forEachCellInRange(state.selectionRange, (_, __, cellId) => {
        delete state.cells[cellId];
      });
      state.formulaValue = '';
    },
    selectAll(state) {
      state.selectedCell = { row: 0, col: 0 };
      state.selectionRange = { startRow: 0, startCol: 0, endRow: state.rows - 1, endCol: state.cols - 1 };
    },
    toggleSelectedStyle(state, action: PayloadAction<'bold' | 'italic' | 'underline'>) {
      pushHistory(state);
      forEachCellInRange(state.selectionRange, (_, __, cellId) => {
        const currentStyle = state.cellStyles[cellId] || {};
        state.cellStyles[cellId] = { ...currentStyle, [action.payload]: !currentStyle[action.payload] };
      });
    },
    setSelectedStyle(state, action: PayloadAction<Partial<CellStyle>>) {
      pushHistory(state);
      forEachCellInRange(state.selectionRange, (_, __, cellId) => {
        state.cellStyles[cellId] = { ...(state.cellStyles[cellId] || {}), ...action.payload };
      });
    },
    setSelectedNumberFormat(state, action: PayloadAction<NumberFormat>) {
      pushHistory(state);
      forEachCellInRange(state.selectionRange, (_, __, cellId) => {
        state.cellStyles[cellId] = { ...(state.cellStyles[cellId] || {}), numberFormat: action.payload };
      });
    },
    copySelection(state) {
      const normalized = getNormalizedRange(state.selectionRange);
      const copiedCells: CellMap = {};
      const copiedStyles: CellStylesMap = {};

      forEachCellInRange(state.selectionRange, (row, col, cellId) => {
        const relativeId = getCellId(row - normalized.startRow, col - normalized.startCol);
        if (state.cells[cellId] !== undefined) copiedCells[relativeId] = state.cells[cellId];
        if (state.cellStyles[cellId]) copiedStyles[relativeId] = state.cellStyles[cellId];
      });

      state.clipboard = {
        rows: normalized.endRow - normalized.startRow + 1,
        cols: normalized.endCol - normalized.startCol + 1,
        cells: copiedCells,
        cellStyles: copiedStyles,
      };
    },
    cutSelection(state) {
      pushHistory(state);
      const normalized = getNormalizedRange(state.selectionRange);
      const copiedCells: CellMap = {};
      const copiedStyles: CellStylesMap = {};

      forEachCellInRange(state.selectionRange, (row, col, cellId) => {
        const relativeId = getCellId(row - normalized.startRow, col - normalized.startCol);
        if (state.cells[cellId] !== undefined) copiedCells[relativeId] = state.cells[cellId];
        if (state.cellStyles[cellId]) copiedStyles[relativeId] = state.cellStyles[cellId];
        delete state.cells[cellId];
        delete state.cellStyles[cellId];
      });

      state.clipboard = {
        rows: normalized.endRow - normalized.startRow + 1,
        cols: normalized.endCol - normalized.startCol + 1,
        cells: copiedCells,
        cellStyles: copiedStyles,
      };
      state.formulaValue = '';
    },
    pasteSelection(state) {
      if (!state.clipboard) return;
      pushHistory(state);

      for (let row = 0; row < state.clipboard.rows; row += 1) {
        for (let col = 0; col < state.clipboard.cols; col += 1) {
          const sourceId = getCellId(row, col);
          const targetId = getCellId(state.selectedCell.row + row, state.selectedCell.col + col);

          if (state.cells[targetId] !== undefined) delete state.cells[targetId];
          if (state.cellStyles[targetId] !== undefined) delete state.cellStyles[targetId];
          if (state.clipboard.cells[sourceId] !== undefined) state.cells[targetId] = state.clipboard.cells[sourceId];
          if (state.clipboard.cellStyles[sourceId] !== undefined) {
            state.cellStyles[targetId] = state.clipboard.cellStyles[sourceId];
          }
        }
      }
    },
    moveSelectedCell(state, action: PayloadAction<{ rowDelta: number; colDelta: number }>) {
      const row = Math.min(Math.max(state.selectedCell.row + action.payload.rowDelta, 0), state.rows - 1);
      const col = Math.min(Math.max(state.selectedCell.col + action.payload.colDelta, 0), state.cols - 1);
      state.selectedCell = { row, col };
      state.selectionRange = { startRow: row, startCol: col, endRow: row, endCol: col };
      state.formulaValue = String(state.cells[getCellId(row, col)] ?? '');
    },
    setColumnWidth(state, action: PayloadAction<{ col: number; width: number }>) {
      pushHistory(state);
      state.columnWidths[action.payload.col] = action.payload.width;
    },
    addRow(state, action: PayloadAction<number>) {
      pushHistory(state);
      const targetRow = action.payload;
      const newCells = { ...state.cells };
      const newStyles = { ...state.cellStyles };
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
      for (const [cellId, style] of Object.entries(state.cellStyles)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colLetter = match[1];
          const rowNum = Number(match[2]);
          if (rowNum >= targetRow + 1) {
            newStyles[`${colLetter}${rowNum + 1}`] = style;
            delete newStyles[cellId];
          }
        }
      }
      state.rows += 1;
      state.cells = newCells;
      state.cellStyles = newStyles;
    },
    deleteRow(state, action: PayloadAction<number>) {
      if (state.rows <= 1) return;
      pushHistory(state);
      const targetRow = action.payload;
      const newCells = { ...state.cells };
      const newStyles = { ...state.cellStyles };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colLetter = match[1];
          const rowNum = Number(match[2]);
          if (rowNum === targetRow + 1) delete newCells[cellId];
          else if (rowNum > targetRow + 1) {
            newCells[`${colLetter}${rowNum - 1}`] = value;
            delete newCells[cellId];
          }
        }
      }
      for (const [cellId, style] of Object.entries(state.cellStyles)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colLetter = match[1];
          const rowNum = Number(match[2]);
          if (rowNum === targetRow + 1) delete newStyles[cellId];
          else if (rowNum > targetRow + 1) {
            newStyles[`${colLetter}${rowNum - 1}`] = style;
            delete newStyles[cellId];
          }
        }
      }
      state.rows -= 1;
      state.cells = newCells;
      state.cellStyles = newStyles;
    },
    addColumn(state, action: PayloadAction<number>) {
      pushHistory(state);
      const targetCol = action.payload;
      const newCells = { ...state.cells };
      const newStyles = { ...state.cellStyles };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colNum = columnLetterToNumber(match[1]);
          if (colNum >= targetCol) {
            newCells[`${getColumnLetter(colNum + 1)}${match[2]}`] = value;
            delete newCells[cellId];
          }
        }
      }
      for (const [cellId, style] of Object.entries(state.cellStyles)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colNum = columnLetterToNumber(match[1]);
          if (colNum >= targetCol) {
            newStyles[`${getColumnLetter(colNum + 1)}${match[2]}`] = style;
            delete newStyles[cellId];
          }
        }
      }
      state.cols += 1;
      state.cells = newCells;
      state.cellStyles = newStyles;
    },
    deleteColumn(state, action: PayloadAction<number>) {
      if (state.cols <= 1) return;
      pushHistory(state);
      const targetCol = action.payload;
      const newCells = { ...state.cells };
      const newStyles = { ...state.cellStyles };
      for (const [cellId, value] of Object.entries(state.cells)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colNum = columnLetterToNumber(match[1]);
          if (colNum === targetCol) delete newCells[cellId];
          else if (colNum > targetCol) {
            newCells[`${getColumnLetter(colNum - 1)}${match[2]}`] = value;
            delete newCells[cellId];
          }
        }
      }
      for (const [cellId, style] of Object.entries(state.cellStyles)) {
        const match = cellId.match(/([A-Z]+)(\d+)/);
        if (match) {
          const colNum = columnLetterToNumber(match[1]);
          if (colNum === targetCol) delete newStyles[cellId];
          else if (colNum > targetCol) {
            newStyles[`${getColumnLetter(colNum - 1)}${match[2]}`] = style;
            delete newStyles[cellId];
          }
        }
      }
      state.cols -= 1;
      state.cells = newCells;
      state.cellStyles = newStyles;
    },
    undo(state) {
      const previous = state.past.pop();
      if (!previous) return;
      state.future.push(createSnapshot(state));
      state.rows = previous.rows;
      state.cols = previous.cols;
      state.cells = previous.cells;
      state.columnWidths = previous.columnWidths;
      state.cellStyles = previous.cellStyles;
    },
    redo(state) {
      const next = state.future.pop();
      if (!next) return;
      state.past.push(createSnapshot(state));
      state.rows = next.rows;
      state.cols = next.cols;
      state.cells = next.cells;
      state.columnWidths = next.columnWidths;
      state.cellStyles = next.cellStyles;
    },
  },
});

export const spreadsheetActions = spreadsheetSlice.actions;
export default spreadsheetSlice.reducer;
