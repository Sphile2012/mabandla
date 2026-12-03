type JoblyLogoProps = {
  size?: number;
  showWordmark?: boolean;
  className?: string;
};

export function JoblyLogo({ size = 40, showWordmark = true, className = '' }: JoblyLogoProps) {
  const icon = size;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`.trim()}>
      <div className="relative select-none" style={{ width: icon, height: icon }} aria-hidden="true">
        <div
          className="absolute inset-0 grid place-items-center rounded-[28%]"
          style={{
            background: '#3B3FE0',
            boxShadow: 'none',
          }}
        >
          <svg
            viewBox="0 0 64 64"
            style={{ width: '62%', height: '62%' }}
          >
            <path
              d="M20 14h14c10 0 16 5 16 13 0 6-3 10-9 12 7 2 11 6 11 13 0 9-7 14-18 14H20V14zm12 21h3c5 0 8-2 8-6s-3-6-8-6h-3v12zm0 22h4c6 0 9-2 9-7s-3-7-9-7h-4v14z"
              fill="white"
              fillOpacity="0.98"
            />
            <path d="M45 10l2.2 4.6L52 17l-4.8 2.4L45 24l-2.2-4.6L38 17l4.8-2.4L45 10z" fill="#fde68a" />
          </svg>
        </div>
      </div>
      {showWordmark && (
        <div className="leading-tight">
          <div className="text-xl font-extrabold tracking-tight text-slate-900">Talentra</div>
          <div className="text-xs font-semibold text-jobly-700/80">Search • Match • Apply • Grow</div>
        </div>
      )}
    </div>
  );
}

export default JoblyLogo;
