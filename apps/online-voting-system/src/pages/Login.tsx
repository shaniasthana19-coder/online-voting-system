import { Link } from 'react-router-dom';
import { loginWithRedirect } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';

function Panel({ title, text, footer, accent }: { title: string; text: string; footer: React.ReactNode; accent?: boolean }) {
  return (
    <section className="flex flex-col items-center px-6 py-14 text-center sm:px-10 md:py-20">
      <h1 className="text-3xl font-bold tracking-tight">For <em className="font-extrabold">{title}</em></h1>
      <p className="mt-4 max-w-md text-muted-foreground">{text}</p>
      <Button size="lg" className={`mt-10 min-w-28 ${accent ? 'admin-theme' : ''}`} onClick={() => loginWithRedirect({ redirectUrl: '/app' })}>Login</Button>
      <div className="mt-12 text-sm">{footer}</div>
    </section>
  );
}

export default function Login() {
  return (
    <div className="relative -my-8 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -top-32 left-1/3 h-72 w-[36rem] rounded-full bg-primary/10 blur-3xl" />
      <div className="relative grid md:grid-cols-2 md:divide-x divide-y md:divide-y-0">
        <Panel title="Voters"
          text="Register with your roll number, get approved, and cast one vote for your class representative."
          footer={<><p>Don't have an account?</p><Link to="/register" className="font-semibold text-primary hover:underline">Register as a voter</Link></>} />
        <Panel title="Admins" accent
          text="Approve voters, run elections, manage candidates and declare the final results."
          footer={<><p>Need admin access?</p><span className="font-semibold text-muted-foreground">Ask your election coordinator</span></>} />
      </div>
    </div>
  );
}
