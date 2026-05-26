import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { registerThunk } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import './Auth.css';

interface LocationState {
  from?: {
    pathname?: string;
  };
}

const isValidEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email);

function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, status, error } = useAppSelector((state) => state.auth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const locationState = location.state as LocationState | null;
  const redirectTo = locationState?.from?.pathname ?? '/dashboard';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (name.trim().length < 2) {
      setFormError('Введите имя');
      return;
    }

    if (!isValidEmail(email)) {
      setFormError('Введите корректный email');
      return;
    }

    if (password.length < 8) {
      setFormError('Пароль должен быть не короче 8 символов');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Пароли не совпадают');
      return;
    }

    setFormError(null);

    try {
      await dispatch(registerThunk({ name, email, password })).unwrap();
      navigate(redirectTo, { replace: true });
    } catch {
      // Ошибка уже записывается в authSlice.
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Регистрация</h1>
        <p className="auth-description">Создайте аккаунт для работы со своими документами.</p>

        <label className="auth-field">
          Имя
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Иван Иванов"
          />
        </label>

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

        <label className="auth-field">
          Подтверждение пароля
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Повторите пароль"
          />
        </label>

        {(formError || error) && <div className="auth-error">{formError ?? error}</div>}

        <button className="auth-button" type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Регистрация...' : 'Зарегистрироваться'}
        </button>

        <p className="auth-link-text">
          Уже есть аккаунт? <Link to="/login" state={{ from: locationState?.from }}>Войти</Link>
        </p>
      </form>
    </div>
  );
}

export default RegisterPage;
