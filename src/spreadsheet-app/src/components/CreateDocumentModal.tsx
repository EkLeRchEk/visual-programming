import { useState } from 'react';
import type { FormEvent } from 'react';
import './CreateDocumentModal.css';

interface CreateDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, rows: number, cols: number) => void;
}

function CreateDocumentModal({ isOpen, onClose, onCreate }: CreateDocumentModalProps) {
  const [name, setName] = useState('');
  const [rows, setRows] = useState(100);
  const [cols, setCols] = useState(26);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (name.trim()) {
      onCreate(name.trim(), rows, cols);
      setName('');
      setRows(100);
      setCols(26);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(event) => event.stopPropagation()}>
        <h2>Создать новый документ</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Название документа</label>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Введите название..."
              autoFocus
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Строки</label>
              <input
                type="number"
                value={rows}
                onChange={(event) => setRows(Math.max(1, Number.parseInt(event.target.value, 10) || 1))}
                min="1"
                max="1000"
              />
            </div>
            <div className="form-group">
              <label>Столбцы</label>
              <input
                type="number"
                value={cols}
                onChange={(event) => setCols(Math.max(1, Number.parseInt(event.target.value, 10) || 1))}
                min="1"
                max="100"
              />
            </div>
          </div>
          <div className="modal-buttons">
            <button type="button" onClick={onClose} className="cancel-button">
              Отмена
            </button>
            <button type="submit" className="create-button">
              Создать
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateDocumentModal;
