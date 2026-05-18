import { describe, expect, it } from 'vitest';
import reducer, { documentsActions } from './documentsSlice';
import type { Document } from '../services/api';

const documentItem: Document = {
  id: 'doc-1',
  userId: 'mock-user-1',
  name: 'Документ',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  data: {
    rows: 10,
    cols: 5,
    cells: {},
    columnWidths: {},
  },
};

describe('documentsSlice', () => {
  it('sets and clears active document', () => {
    const withActive = reducer(undefined, documentsActions.setActiveDocument(documentItem));
    expect(withActive.activeDocument?.id).toBe('doc-1');

    const cleared = reducer(withActive, documentsActions.clearActiveDocument());
    expect(cleared.activeDocument).toBeNull();
  });

  it('updates active document data', () => {
    const withActive = reducer(undefined, documentsActions.setActiveDocument(documentItem));
    const updated = reducer(
      withActive,
      documentsActions.updateActiveDocumentData({
        data: {
          rows: 2,
          cols: 2,
          cells: { A1: 123 },
          columnWidths: {},
        },
      }),
    );

    expect(updated.activeDocument?.data.cells.A1).toBe(123);
  });
});
