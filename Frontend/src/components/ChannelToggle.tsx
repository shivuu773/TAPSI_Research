import type { Channel } from '../types';

interface ChannelToggleProps {
  value: Channel;
  onChange: (channel: Channel) => void;
  disabled?: boolean;
}

export default function ChannelToggle({
  value,
  onChange,
  disabled = false,
}: ChannelToggleProps) {
  const options: { id: Channel; label: string }[] = [
    { id: 'sms', label: 'Mobile number' },
    { id: 'email', label: 'Email' },
  ];

  return (
    <div
      role="tablist"
      aria-label="Sign-in method"
      className="grid grid-cols-2 rounded-lg border border-[#DDE4EC] bg-[#F4F7FA] p-1"
    >
      {options.map((opt) => {
        const selected = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={selected}
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            className={[
              'rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy',
              selected
                ? 'bg-white text-navy shadow-xs'
                : 'text-[#0F1B2D]/75 hover:text-navy',
              disabled ? 'cursor-not-allowed opacity-60' : '',
            ].join(' ')}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}