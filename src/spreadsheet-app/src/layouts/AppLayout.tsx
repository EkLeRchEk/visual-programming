import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { authActions } from '../store/authSlice';
import { documentsActions } from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import './AppLayout.css';

function AppLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const activeDocument = useAppSelector((state) => state.documents.activeDocument);
  const user = useAppSelector((state) => state.auth.user);
  const isDocumentPage = location.pathname.startsWith('/documents/');

  const handleLogout = () => {
    dispatch(documentsActions.clearActiveDocument());
    dispatch(authActions.logout());
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-layout">
      <header className="app-layout-header">
        <Link to="/dashboard" className="app-layout-logo">Spreadsheet App</Link>
        <nav className="app-layout-nav">
          <NavLink to="/dashboard">Документы</NavLink>
          <NavLink to="/profile">Профиль</NavLink>
        </nav>
        <div className="app-layout-user">
          <span>{user?.name}</span>
          <button type="button" onClick={handleLogout}>Выйти</button>
        </div>
      </header>

      <div className="app-layout-body">
        <aside className="app-layout-sidebar">
          <NavLink to="/dashboard">Мои документы</NavLink>
          <NavLink to="/profile">Профиль</NavLink>
        </aside>

        <main className="app-layout-main">
          <div className="breadcrumbs">
            <Link to="/dashboard">Мои документы</Link>
            {isDocumentPage && (
              <>
                <span>→</span>
                <span>{activeDocument?.name ?? 'Документ'}</span>
              </>
            )}
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
