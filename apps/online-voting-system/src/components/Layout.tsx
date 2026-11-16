import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { logout } from 'zitejs/auth';
import { Menu, Vote, X } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { Toaster } from '@project/components/ui/sonner';
import { useSession } from '../lib/session';

const voterLinks = [
  { to: '/voter', label: 'Dashboard', end: true },
  { to: '/voter/elections', label: 'Elections' },
];
const adminLinks = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/voters', label: 'Voters' },
  { to: '/admin/elections', label: 'Elections' },
];

export default function Layout({ area }: { area: 'public' | 'voter' | 'admin' }) {
  const { signedIn, data } = useSession();
  const [open, setOpen] = useState(false);
  const links = area === 'admin' ? adminLinks : area === 'voter' ? voterLinks : [];
  return (
    <div className={cn('min-h-screen flex flex-col', area === 'admin' && 'admin-theme')}>
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Vote className="h-5 w-5" /></span>
            <span className="hidden sm:inline">Online Voting System</span>
            {area === 'admin' && <span className="rounded-md bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">Admin</span>}
          </Link>
          <nav className="ml-auto hidden items-center gap-1 md:flex">
            {links.map((l) => <NavItem key={l.to} {...l} />)}
            {signedIn && area === 'public' && data && (
              <NavItem to={data.isAdmin ? '/admin' : '/voter'} label="My dashboard" />
            )}
            {signedIn && <Button variant="ghost" onClick={() => logout()}>Logout</Button>}
          </nav>
          <Button variant="ghost" size="icon" className="ml-auto md:hidden" aria-label="Menu" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
        {open && (
          <nav className="flex flex-col gap-1 border-t px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            {links.map((l) => <NavItem key={l.to} {...l} />)}
            {signedIn && <Button variant="ghost" className="justify-start" onClick={() => logout()}>Logout</Button>}
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8"><Outlet /></main>
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">Class Representative Election · College project</footer>
      <Toaster />
    </div>
  );
}

function NavItem({ to, label, end }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cn(
      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:text-foreground',
    )}>{label}</NavLink>
  );
}
