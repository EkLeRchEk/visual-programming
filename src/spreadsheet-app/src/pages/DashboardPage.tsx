import { useNavigate } from 'react-router-dom';
import Dashboard from '../components/Dashboard';
import CreateDocumentModal from '../components/CreateDocumentModal';
import type { Document } from '../services/api';
import { createDocumentThunk } from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { spreadsheetActions } from '../store/spreadsheetSlice';
import { uiActions } from '../store/uiSlice';

function DashboardPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const showCreateModal = useAppSelector((state) => state.ui.showCreateModal);

  const openDocument = (documentItem: Document) => {
    dispatch(spreadsheetActions.loadSpreadsheetData(documentItem.data));
    dispatch(uiActions.setHasUnsavedChanges(false));
    dispatch(uiActions.setSaveStatus(null));
    navigate(`/documents/${documentItem.id}`);
  };

  const createDocument = async (name: string, rows: number, cols: number) => {
    try {
      const newDocument = await dispatch(createDocumentThunk({ name, rows, cols })).unwrap();
      openDocument(newDocument);
      dispatch(uiActions.setShowCreateModal(false));
    } catch {
      alert('Ошибка при создании документа');
    }
  };

  return (
    <>
      <Dashboard
        onSelectDocument={openDocument}
        onCreateNew={() => dispatch(uiActions.setShowCreateModal(true))}
      />
      <CreateDocumentModal
        isOpen={showCreateModal}
        onClose={() => dispatch(uiActions.setShowCreateModal(false))}
        onCreate={createDocument}
      />
    </>
  );
}

export default DashboardPage;
