import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4 py-12">
      <div className="w-full rounded-xl border border-[#DDE4EC] bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <h1 className="text-2xl font-bold text-navy dark:text-sky-200">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#0F1B2D]/80 dark:text-slate-300">
          The page you requested does not exist.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:bg-sky-600 dark:hover:bg-sky-500"
        >
          Back to risk map
        </Link>
      </div>
    </main>
  );
}