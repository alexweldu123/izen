import { useEffect, type ComponentType, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { UserRole } from '@izone/shared';
import { useAuth } from '../lib/auth';

// Gate a route by role. Anonymous users go to /login; authenticated users whose
// role isn't allowed are sent to their own home (`/`). Prevents, e.g., a
// therapist opening the member-only onboarding flow by URL.
export function RoleRoute({ allow, children }: { allow: UserRole[]; children: ReactNode }) {
  const { status, user } = useAuth();
  const navigate = useNavigate();
  const allowed = user ? allow.includes(user.role) : false;

  useEffect(() => {
    if (status === 'anonymous') navigate('/login', { replace: true });
    else if (status === 'authenticated' && !allowed) navigate('/', { replace: true });
  }, [status, allowed, navigate]);

  if (status !== 'authenticated') return <p className="text-muted-foreground">Loading…</p>;
  if (!allowed) return null; // redirecting
  return <>{children}</>;
}

// HOC form so the route config (a .ts file) can wrap page components without JSX.
export function withRole<P extends object>(
  Component: ComponentType<P>,
  allow: UserRole[],
): ComponentType<P> {
  return function RoleGuarded(props: P) {
    return (
      <RoleRoute allow={allow}>
        <Component {...props} />
      </RoleRoute>
    );
  };
}
