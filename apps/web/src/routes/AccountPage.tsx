import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router';
import type { UserRole } from '@izone/shared';
import { useAuth } from '../lib/auth';

const ROLE_LABEL: Record<UserRole, string> = {
  MEMBER: 'Member',
  THERAPIST: 'Therapist',
  SUPER_ADMIN: 'Administrator',
  EDITOR: 'Editor',
};

export function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null; // route is role-guarded; this is just a type guard

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <>
      <Helmet>
        <title>Account · izone</title>
      </Helmet>

      <h1 className="text-3xl font-bold tracking-tight">Account</h1>
      <p className="text-muted-foreground mt-2">Manage your profile and preferences.</p>

      <section className="border-border bg-surface shadow-elevated mt-8 max-w-2xl rounded-2xl border p-6">
        <h2 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
          Profile
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground text-xs">Name</dt>
            <dd className="text-foreground mt-0.5 font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Email</dt>
            <dd className="text-foreground mt-0.5 font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Role</dt>
            <dd className="text-foreground mt-0.5 font-medium">{ROLE_LABEL[user.role]}</dd>
          </div>
        </dl>
      </section>

      <section className="border-border bg-surface shadow-elevated mt-6 max-w-2xl rounded-2xl border p-6">
        <h2 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
          Session
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">Sign out of izone on this device.</p>
        <button
          type="button"
          onClick={handleLogout}
          className="bg-destructive text-on-destructive shadow-elevated mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition duration-200 hover:opacity-90 active:scale-[0.98]"
        >
          Log out
        </button>
      </section>
    </>
  );
}
