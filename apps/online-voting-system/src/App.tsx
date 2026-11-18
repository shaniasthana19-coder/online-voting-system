import { ReactNode, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { loginWithRedirect } from 'zitejs/auth';
import { SessionProvider, useSession } from './lib/session';
import Layout from './components/Layout';
import { Loading, Empty } from './components/ui-bits';
import Home from './pages/Home';
import Register from './pages/Register';
import Login from './pages/Login';
import VoterDashboard from './pages/voter/VoterDashboard';
import Elections from './pages/voter/Elections';
import ElectionDetail from './pages/voter/ElectionDetail';
import VoteConfirmation from './pages/voter/VoteConfirmation';
import Results from './pages/Results';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminVoters from './pages/admin/AdminVoters';
import AdminElections from './pages/admin/AdminElections';
import AdminElectionDetail from './pages/admin/AdminElectionDetail';

function SignInGate({ children }: { children: ReactNode }) {
  const { loading, signedIn } = useSession();
  const loc = useLocation();
  useEffect(() => {
    if (!loading && !signedIn) loginWithRedirect({ redirectUrl: loc.pathname });
  }, [loading, signedIn, loc.pathname]);
  if (loading || !signedIn) return <Loading />;
  return <>{children}</>;
}

function VoterOnly({ children }: { children: ReactNode }) {
  const { data } = useSession();
  if (!data) return <Loading />;
  if (data.isAdmin) return <Navigate to="/admin" replace />;
  if (!data.profile) return <Navigate to="/register" replace />;
  return <>{children}</>;
}

function AdminOnly({ children }: { children: ReactNode }) {
  const { data } = useSession();
  if (!data) return <Loading />;
  if (!data.isAdmin) return <Empty title="403 — Admins only">You don't have permission to view this page.</Empty>;
  return <>{children}</>;
}

function AfterLogin() {
  const { data } = useSession();
  if (!data) return <Loading />;
  return <Navigate to={data.isAdmin ? '/admin' : data.profile ? '/voter' : '/register'} replace />;
}

const voter = (el: ReactNode) => <SignInGate><VoterOnly>{el}</VoterOnly></SignInGate>;
const admin = (el: ReactNode) => <SignInGate><AdminOnly>{el}</AdminOnly></SignInGate>;

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout area="public" />}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/app" element={<SignInGate><AfterLogin /></SignInGate>} />
            <Route path="/register" element={<SignInGate><Register /></SignInGate>} />
          </Route>
          <Route element={<Layout area="voter" />}>
            <Route path="/voter" element={voter(<VoterDashboard />)} />
            <Route path="/voter/elections" element={voter(<Elections />)} />
            <Route path="/voter/elections/:id" element={voter(<ElectionDetail />)} />
            <Route path="/voter/elections/:id/confirmation" element={voter(<VoteConfirmation />)} />
            <Route path="/voter/elections/:id/results" element={voter(<Results />)} />
          </Route>
          <Route element={<Layout area="admin" />}>
            <Route path="/admin" element={admin(<AdminDashboard />)} />
            <Route path="/admin/voters" element={admin(<AdminVoters />)} />
            <Route path="/admin/elections" element={admin(<AdminElections />)} />
            <Route path="/admin/elections/:id" element={admin(<AdminElectionDetail />)} />
            <Route path="/admin/elections/:id/results" element={admin(<Results admin />)} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
