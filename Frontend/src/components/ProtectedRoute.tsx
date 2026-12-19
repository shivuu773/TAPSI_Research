import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center text-sm text-[#0F1B2D]/75">
        Checking session...
      </main>
    );
  }

  if (status !== 'signedIn') {
    return <Navigate to="/signin" replace />;
  }

  return <>{children}</>;
}