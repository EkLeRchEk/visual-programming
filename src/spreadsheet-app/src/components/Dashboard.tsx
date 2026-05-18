import { useEffect, useState } from 'react';
import type { Document } from '../services/api';
import { getColumnLetter } from '../utils/exportImport';
import {
  deleteDocumentThunk,
  duplicateDocumentThunk,
  fetchDocuments,
  updateDocumentThunk,
} from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import './Dashboard.css';

interface DashboardProps {
  onSelectDocument: (doc: Document) => void;
  onCreateNew: () => void;
}

const formatDate = (dateString: string) => {
  const date = new Date(dateString);

  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getPreview = (documentItem: Document) => {
  if (documentItem.preview) return documentItem.preview;

  const preview: string[][] = [];
  const { data } = documentItem;
  const maxRows = Math.min(3, data.rows);
  const maxCols = Math.min(3, data.cols);

  for (let rowIndex = 0; rowIndex < maxRows; rowIndex += 1) {
    const row: string[] = [];

    for (let columnIndex = 0; columnIndex < maxCols; columnIndex += 1) {
      const cellId = `${getColumnLetter(columnIndex)}${rowIndex + 1}`;
      const value = data.cells[cellId];

      if (typeof value === 'string' && value.startsWith('=')) {
        row.push('Формула');
      } else if (typeof value === 'boolean') {
        row.push(value ? 'TRUE' : 'FALSE');
      } else if (typeof value === 'number') {
        row.push(value.toString());
      } else if (typeof value === 'string') {
        row.push(value.substring(0, 5));
      } else {
        row.push('');
      }
    }

    preview.push(row);
  }

  return preview;
};

function Dashboard({ onSelectDocument, onCreateNew }: DashboardProps) {
  const dispatch = useAppDispatch();
  const { documents, status } = useAppSelector((state) => state.documents);
  const loading = status === 'loading';
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    void dispatch(fetchDocuments());
  }, [dispatch]);

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteDocumentThunk(id)).unwrap();
      setDeleteConfirmId(null);
    } catch (error) {
      console.error('Failed to delete document:', error);
    }
  };

  const handleRename = async (id: string) => {
    if (!newName.trim()) return;

    try {
      await dispatch(updateDocumentThunk({ id, dto: { name: newName.trim() } })).unwrap();
      setRenamingId(null);
      setNewName('');
    } catch (error) {
      console.error('Failed to rename document:', error);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await dispatch(duplicateDocumentThunk(id)).unwrap();
    } catch (error) {
      console.error('Failed to duplicate document:', error);
    }
  };

  if (loading) {
    return <div className="dashboard-loading">Загрузка документов...</div>;
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Мои документы</h1>
        <button className="create-button" onClick={onCreateNew}>
          + Новый документ
        </button>
      </div>

      <div className="documents-grid">
        {documents.map((documentItem) => {
          const preview = getPreview(documentItem);

          return (
            <div key={documentItem.id} className="document-card">
              <div className="document-preview" onClick={() => onSelectDocument(documentItem)}>
                <table className="preview-table">
                  <tbody>
                    {preview.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, columnIndex) => (
                          <td key={columnIndex} className="preview-cell">
                            {cell}
                          </td>
                        ))}
                        {row.length < 3 &&
                          Array.from({ length: 3 - row.length }).map((_, columnIndex) => (
                            <td key={`empty-${columnIndex}`} className="preview-cell" />
                          ))}
                      </tr>
                    ))}
                    {preview.length < 3 &&
                      Array.from({ length: 3 - preview.length }).map((_, rowIndex) => (
                        <tr key={`empty-row-${rowIndex}`}>
                          {Array.from({ length: 3 }).map((_, columnIndex) => (
                            <td key={columnIndex} className="preview-cell" />
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="document-info">
                {renamingId === documentItem.id ? (
                  <input
                    type="text"
                    className="rename-input"
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void handleRename(documentItem.id);
                      if (event.key === 'Escape') setRenamingId(null);
                    }}
                    autoFocus
                  />
                ) : (
                  <h3 className="document-name">{documentItem.name}</h3>
                )}
                <div className="document-meta">
                  <span>Создан: {formatDate(documentItem.createdAt)}</span>
                  <span>Изменён: {formatDate(documentItem.updatedAt)}</span>
                </div>
                <div className="document-actions">
                  <button onClick={() => onSelectDocument(documentItem)} className="action-button">
                    Открыть
                  </button>
                  <button
                    onClick={() => {
                      setRenamingId(documentItem.id);
                      setNewName(documentItem.name);
                    }}
                    className="action-button"
                  >
                    Переименовать
                  </button>
                  <button onClick={() => void handleDuplicate(documentItem.id)} className="action-button">
                    Дублировать
                  </button>
                  <button onClick={() => setDeleteConfirmId(documentItem.id)} className="action-button delete">
                    Удалить
                  </button>
                </div>
              </div>

              {deleteConfirmId === documentItem.id && (
                <div className="delete-confirm">
                  <p>Удалить документ &quot;{documentItem.name}&quot;?</p>
                  <div className="delete-confirm-buttons">
                    <button onClick={() => void handleDelete(documentItem.id)} className="confirm-delete">
                      Да, удалить
                    </button>
                    <button onClick={() => setDeleteConfirmId(null)} className="cancel-delete">
                      Отмена
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {documents.length === 0 && (
        <div className="empty-state">
          <p>У вас пока нет документов</p>
          <button onClick={onCreateNew}>Создать первый документ</button>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
