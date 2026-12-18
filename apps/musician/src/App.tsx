import { Navigate, Route, Routes } from 'react-router';
import { ChurchSpinner, JoinPage, LoginPage, RegisterPage, SermonEditor, useAuth } from '@shalom/web';
import { Layout } from './components/Layout';
import { AdminPage } from './pages/Admin';
import { HomePage } from './pages/Home';
import { LineupEditor } from './pages/LineupEditor';
import { ServicePage } from './pages/ServicePage';
import { ServicesPage } from './pages/Services';
import { SongEditor } from './pages/SongEditor';
import { SongPage } from './pages/SongPage';
import { SongsPage } from './pages/Songs';
import { TeamPage } from './pages/Team';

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
          <Route index element={<HomePage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="services/:serviceId" element={<ServicePage />} />
          {can('leader') && <Route path="services/:serviceId/edit" element={<LineupEditor />} />}
          {can('pastor') && <Route path="services/:serviceId/sermon" element={<SermonEditor />} />}
          <Route path="team" element={<TeamPage />} />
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
