import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <div className="not-found-page">
      <div className="not-found-card">
        <div className="not-found-label">Ошибка маршрута</div>
        <div className="not-found-code">404</div>
        <h1>Страница не найдена</h1>
        <p>
          Такого адреса нет в приложении, либо документ был удалён или недоступен текущему
          пользователю.
        </p>
        <Link to="/dashboard" className="not-found-button">
          Вернуться к документам
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
