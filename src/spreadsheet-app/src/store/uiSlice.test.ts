import { describe, expect, it } from 'vitest';
import reducer, { uiActions } from './uiSlice';

describe('uiSlice', () => {
  it('changes modal and save state', () => {
    let state = reducer(undefined, uiActions.setShowCreateModal(true));
    expect(state.showCreateModal).toBe(true);

    state = reducer(state, uiActions.setSaveStatus('saving'));
    expect(state.saveStatus).toBe('saving');

    state = reducer(state, uiActions.setHasUnsavedChanges(true));
    expect(state.hasUnsavedChanges).toBe(true);
  });
});
