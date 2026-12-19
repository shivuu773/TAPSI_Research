import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function Profile() {
  const navigate = useNavigate();
  const { user, logout, deleteAccount } = useAuth();

  const [confirmingDelete, setConfirmingDelete] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return null;
  }

  const memberSince = new Date(user.created_at).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handleSignOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await logout();
      navigate('/', { replace: true });
    } catch {
      setError('Could not sign out. Please try again.');
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      navigate('/', { replace: true });
    } catch {
      setError('Could not delete account. Please try again.');
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#DDE4EC] bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-navy">Your profile</h1>

        <dl className="mt-6 divide-y divide-[#DDE4EC] text-sm">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-[#0F1B2D]/70">Contact</dt>
            <dd className="font-medium text-[#0F1B2D]">
              {user.identifier_masked}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-[#0F1B2D]/70">Sign-in channel</dt>
            <dd className="font-medium uppercase text-[#0F1B2D]">
              {user.channel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-[#0F1B2D]/70">Member since</dt>
            <dd className="font-medium text-[#0F1B2D]">{memberSince}</dd>
          </div>
        </dl>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={busy}
            className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50"
          >
            Sign out
          </button>

          {!confirmingDelete && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
              className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50"
            >
              Delete my account
            </button>
          )}
        </div>

        {confirmingDelete && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-900">
              Delete your account permanently?
            </p>
            <p className="mt-1 text-xs text-red-800">
              This removes your contact detail and saved trips. This cannot be
              undone.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={busy}
                className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-50"
              >
                {busy ? 'Deleting...' : 'Yes, delete my account'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={busy}
                className="rounded-lg border border-[#DDE4EC] bg-white px-3.5 py-2 text-xs font-medium text-[#0F1B2D] hover:bg-[#F4F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}