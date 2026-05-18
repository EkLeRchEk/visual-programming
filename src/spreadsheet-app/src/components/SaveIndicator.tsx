import './SaveIndicator.css';

interface SaveIndicatorProps {
  status: 'saving' | 'saved' | 'error' | null;
}

function SaveIndicator({ status }: SaveIndicatorProps) {
  if (!status) return null;

  const iconByStatus = {
    saving: '',
    saved: '',
    error: '',
  } as const;

  const textByStatus = {
    saving: 'Сохранение...',
    saved: 'Сохранено',
    error: 'Ошибка сохранения',
  } as const;

  return (
    <div className={`save-indicator ${status}`}>
      <span className="save-icon">{iconByStatus[status]}</span>
      <span>{textByStatus[status]}</span>
    </div>
  );
}

export default SaveIndicator;
