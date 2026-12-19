import { useTheme } from '../context/themeContextObject';

export interface TrustComponents {
  V: number; // Verification (0-1)
  R: number; // Review credibility (0-1)
  H: number; // Service history (0-1)
  S: number; // Satisfaction (0-1)
}

interface TrustBadgeProps {
  trustScore: number;
  verifiedOnChain: boolean;
  components: TrustComponents;
}

const COMPONENT_LABELS: {
  key: keyof TrustComponents;
  code: string;
  meaning: string;
}[] = [
  { key: 'V', code: 'V', meaning: 'Verification' },
  { key: 'R', code: 'R', meaning: 'Review credibility' },
  { key: 'H', code: 'H', meaning: 'Service history' },
  { key: 'S', code: 'S', meaning: 'Satisfaction' },
];

export default function TrustBadge({
  trustScore,
  verifiedOnChain,
  components,
}: TrustBadgeProps) {
  const { theme } = useTheme();

  const clamped = Math.max(0, Math.min(1, trustScore));
  const pct = clamped * 100;
  const ringColor =
    clamped >= 0.75
      ? theme === 'dark'
        ? '#38BDF8'
        : '#2B6CB0'
      : theme === 'dark'
        ? '#FBBF24'
        : '#D97706';
  const trackColor = theme === 'dark' ? '#334155' : '#E6EEF5';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div
          className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(${ringColor} ${pct}%, ${trackColor} ${pct}% 100%)`,
          }}
          aria-label={`Trust score ${clamped.toFixed(2)} out of 1`}
        >
          <div className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-white dark:bg-slate-900">
            <span className="text-lg font-bold text-[#0F1B2D] dark:text-slate-100">
              {clamped.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#0F1B2D]/75 dark:text-slate-300">
            Provider trust score (0-1)
          </p>
          {verifiedOnChain && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:bg-sky-900/60 dark:text-sky-200">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.3a1 1 0 0 1-1.42-.004L3.29 9.21a1 1 0 1 1 1.42-1.408l4.044 4.078 6.536-6.584a1 1 0 0 1 1.414-.006Z"
                  clipRule="evenodd"
                />
              </svg>
              Verified credential
            </span>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2 border-t border-[#DDE4EC] pt-3 text-xs dark:border-slate-700">
        {COMPONENT_LABELS.map(({ key, code, meaning }) => {
          const val = Math.max(0, Math.min(1, components[key]));
          return (
            <div
              key={key}
              className="rounded-lg bg-[#F4F7FA] px-2.5 py-2 dark:bg-slate-800"
            >
              <dt className="flex items-center justify-between gap-1 text-[#0F1B2D]/75 dark:text-slate-300">
                <span className="font-semibold text-navy dark:text-sky-300">
                  {code}
                </span>
                <span className="font-mono font-semibold text-[#0F1B2D] dark:text-slate-100">
                  {val.toFixed(2)}
                </span>
              </dt>
              <dd className="mt-0.5 truncate text-[11px] text-[#0F1B2D]/70 dark:text-slate-400">
                {meaning}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}