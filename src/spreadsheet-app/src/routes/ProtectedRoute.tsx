import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { authService } from '../services/api';
import { refreshSessionThunk } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

function ProtectedRoute() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const { isAuthenticated, status } = useAppSelector((state) => state.auth);
  const hasRefreshToken = Boolean(authService.getRefreshToken());

  useEffect(() => {
    if (!isAuthenticated && hasRefreshToken && status !== 'loading') {
      void dispatch(refreshSessionThunk());
    }
  }, [dispatch, hasRefreshToken, isAuthenticated, status]);

  if (!isAuthenticated && hasRefreshToken && status === 'loading') {
    return <div style={{ padding: 24 }}>Восстановление сессии...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
