import { Navigate, Route, Routes } from 'react-router';
import { ChurchSpinner, JoinPage, LoginPage, RegisterPage, useAuth } from '@setflow/web';
import { Layout } from './components/Layout';
import { AdminPage } from './pages/Admin';
import { LineupEditor } from './pages/LineupEditor';
import { ServicePage } from './pages/ServicePage';
import { ServicesPage } from './pages/Services';
import { SongEditor } from './pages/SongEditor';
import { SongPage } from './pages/SongPage';
import { SongsPage } from './pages/Songs';

export function App() {
  const { user, loading, current, can } = useAuth();
  if (loading) {
    return <ChurchSpinner />;
  }
  return (
    <Routes>
      <Route path="/join/:code" element={<JoinPage />} />
      {!user || !current ? (
        <>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<LoginPage />} />
        </>
      ) : (
        <Route element={<Layout />}>
          <Route index element={<ServicesPage />} />
          <Route path="services/:serviceId" element={<ServicePage />} />
          {can('leader') && <Route path="services/:serviceId/edit" element={<LineupEditor />} />}
          <Route path="songs" element={<SongsPage />} />
          {can('leader') && <Route path="songs/new" element={<SongEditor />} />}
          <Route path="songs/:songId" element={<SongPage />} />
          {can('leader') && <Route path="songs/:songId/edit" element={<SongEditor />} />}
          {can('admin') && <Route path="admin" element={<AdminPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      )}
    </Routes>
  );
}
