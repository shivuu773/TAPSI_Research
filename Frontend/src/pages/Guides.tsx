import { useEffect, useState } from 'react';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000';

interface Provider {
  provider_id: string;
  name: string;
  trust_score: number;
  verified: boolean;
  components: {
    V: number;
    R: number;
    H: number;
    S: number;
  };
}

export default function Guides() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/providers`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (active) {
          setProviders(data.providers ?? []);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load guides');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Local guides &amp; providers
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Live provider trust profiles fetched from the TAPSI backend.
        </p>
      </div>

      {loading && (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading guides...</p>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-4 text-sm text-red-300">
          Unable to load guides: {error}
        </div>
      )}

      {!loading && !error && (
        <div className="grid gap-6 md:grid-cols-3">
          {providers.map((p) => {
            const isHigh = p.trust_score >= 0.75;
            const ringColor = isHigh ? 'border-sky-400' : 'border-amber-400';

            return (
              <div
                key={p.provider_id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {p.name}
                </h2>

                <div className="my-5 flex items-center gap-4">
                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-full border-4 ${ringColor} text-lg font-bold text-slate-900 dark:text-white`}
                  >
                    {p.trust_score.toFixed(2)}
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Provider trust score (0–1)
                    </div>
                    {p.verified && (
                      <span className="mt-1 inline-block rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-400">
                        ✓ Verified credential
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-slate-100 p-2.5 dark:bg-slate-800/80">
                    <div className="flex justify-between font-semibold text-sky-400">
                      <span>V</span>
                      <span className="text-slate-900 dark:text-white">
                        {p.components.V.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      Verification
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-2.5 dark:bg-slate-800/80">
                    <div className="flex justify-between font-semibold text-sky-400">
                      <span>R</span>
                      <span className="text-slate-900 dark:text-white">
                        {p.components.R.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      Review credibility
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-2.5 dark:bg-slate-800/80">
                    <div className="flex justify-between font-semibold text-sky-400">
                      <span>H</span>
                      <span className="text-slate-900 dark:text-white">
                        {p.components.H.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      Service history
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-2.5 dark:bg-slate-800/80">
                    <div className="flex justify-between font-semibold text-sky-400">
                      <span>S</span>
                      <span className="text-slate-900 dark:text-white">
                        {p.components.S.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      Satisfaction
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}