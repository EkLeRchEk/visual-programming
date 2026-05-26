import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { loginThunk } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import './Auth.css';

interface LocationState {
  from?: {
    pathname?: string;
  };
}

const isValidEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email);

function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, status, error } = useAppSelector((state) => state.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const locationState = location.state as LocationState | null;
  const redirectTo = locationState?.from?.pathname ?? '/dashboard';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValidEmail(email)) {
      setFormError('Введите корректный email');
      return;
    }

    if (password.length < 8) {
      setFormError('Пароль должен быть не короче 8 символов');
      return;
    }

    setFormError(null);

    try {
      await dispatch(loginThunk({ email, password })).unwrap();
      navigate(redirectTo, { replace: true });
    } catch {
      // Ошибка уже записывается в authSlice.
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Вход</h1>
        <p className="auth-description">Войдите, чтобы открыть свои документы.</p>

        <label className="auth-field">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="student@example.com"
          />
        </label>

        <label className="auth-field">
          Пароль
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Минимум 8 символов"
          />
        </label>

        {(formError || error) && <div className="auth-error">{formError ?? error}</div>}

        <button className="auth-button" type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Вход...' : 'Войти'}
        </button>

        <p className="auth-link-text">
          Нет аккаунта? <Link to="/register" state={{ from: locationState?.from }}>Зарегистрироваться</Link>
        </p>
      </form>
    </div>
  );
}

export default LoginPage;
