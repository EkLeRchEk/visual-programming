import { describe, expect, it } from 'vitest';
import reducer, { spreadsheetActions } from './spreadsheetSlice';

const initialState = reducer(undefined, { type: 'unknown' });

describe('spreadsheetSlice', () => {
  it('updates a cell and supports undo/redo', () => {
    const changed = reducer(
      initialState,
      spreadsheetActions.updateCell({ row: 0, col: 0, value: 10 }),
    );

    expect(changed.cells.A1).toBe(10);

    const undone = reducer(changed, spreadsheetActions.undo());
    expect(undone.cells.A1).toBeUndefined();

    const redone = reducer(undone, spreadsheetActions.redo());
    expect(redone.cells.A1).toBe(10);
  });

  it('loads spreadsheet data without adding history', () => {
    const loaded = reducer(
      initialState,
      spreadsheetActions.loadSpreadsheetData({
        rows: 5,
        cols: 4,
        cells: { B2: 'test' },
        columnWidths: { 1: 180 },
      }),
    );

    expect(loaded.rows).toBe(5);
    expect(loaded.cols).toBe(4);
    expect(loaded.cells.B2).toBe('test');
    expect(loaded.columnWidths[1]).toBe(180);
    expect(loaded.past).toHaveLength(0);
  });
});
