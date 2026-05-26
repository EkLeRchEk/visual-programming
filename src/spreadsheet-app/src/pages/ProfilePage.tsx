import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { changePasswordThunk, updateProfileNameThunk } from '../store/authSlice';
import { fetchDocuments } from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

function ProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const authStatus = useAppSelector((state) => state.auth.status);
  const documentsCount = useAppSelector((state) => state.documents.documents.length);
  const [name, setName] = useState(user?.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void dispatch(fetchDocuments());
  }, [dispatch]);


  const handleNameSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (name.trim().length < 2) {
      setError('Имя должно быть не короче 2 символов');
      return;
    }

    try {
      await dispatch(updateProfileNameThunk(name)).unwrap();
      setMessage('Имя успешно изменено');
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Не удалось изменить имя');
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (newPassword.length < 8) {
      setError('Новый пароль должен быть минимум 8 символов');
      return;
    }

    if (newPassword !== repeatPassword) {
      setError('Пароли не совпадают');
      return;
    }

    try {
      await dispatch(changePasswordThunk({ currentPassword, newPassword })).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setRepeatPassword('');
      setMessage('Пароль успешно изменён');
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Не удалось изменить пароль');
    }
  };

  return (
    <div className="profile-page">
      <h1>Профиль</h1>

      {message && <div className="profile-message">{message}</div>}
      {error && <div className="profile-error">{error}</div>}

      <div className="profile-card">
        <p><strong>Имя:</strong> {user?.name ?? 'Неизвестно'}</p>
        <p><strong>Email:</strong> {user?.email ?? 'Неизвестно'}</p>
        <p><strong>ID пользователя:</strong> {user?.id ?? 'Неизвестно'}</p>
        <p><strong>Дата регистрации:</strong> {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('ru-RU') : 'Неизвестно'}</p>
        <p><strong>Количество документов:</strong> {documentsCount}</p>
      </div>

      <form className="profile-form" onSubmit={handleNameSubmit}>
        <h2>Изменить имя</h2>
        <label>
          Новое имя
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button disabled={authStatus === 'loading'} type="submit">Сохранить имя</button>
      </form>

      <form className="profile-form" onSubmit={handlePasswordSubmit}>
        <h2>Сменить пароль</h2>
        <label>
          Текущий пароль
          <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        </label>
        <label>
          Новый пароль
          <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        </label>
        <label>
          Повторите пароль
          <input type="password" value={repeatPassword} onChange={(event) => setRepeatPassword(event.target.value)} />
        </label>
        <button disabled={authStatus === 'loading'} type="submit">Сменить пароль</button>
      </form>
    </div>
  );
}

export default ProfilePage;
