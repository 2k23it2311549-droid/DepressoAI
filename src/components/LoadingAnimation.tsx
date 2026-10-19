interface LoadingAnimationProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'spinner' | 'dots' | 'pulse';
}

export function LoadingAnimation({
  message = 'Processing...',
  size = 'md',
  variant = 'spinner',
}: LoadingAnimationProps) {
  const sizes = { sm: 'w-6 h-6', md: 'w-10 h-10', lg: 'w-16 h-16' };
  const textSizes = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };

  if (variant === 'dots') {
    return (
      <div className="flex flex-col items-center gap-4 py-8">
        <div className="flex gap-2">
          {[0, 1, 2].map(i => (
            <div
              key={i}
              className="w-3 h-3 rounded-full bg-violet-400"
              style={{ animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }}
            />
          ))}
        </div>
        {message && <p className={`${textSizes[size]} text-slate-400`}>{message}</p>}
      </div>
    );
  }

  if (variant === 'pulse') {
    return (
      <div className="flex flex-col items-center gap-4 py-8">
        <div className="relative">
          <div className={`${sizes[size]} rounded-full bg-violet-500/30 animate-ping absolute inset-0`} />
          <div className={`${sizes[size]} rounded-full bg-violet-500/60`} />
        </div>
        {message && <p className={`${textSizes[size]} text-slate-400 animate-pulse`}>{message}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <div className={`${sizes[size]} border-2 border-violet-400/30 border-t-violet-400 rounded-full animate-spin`} />
      {message && <p className={`${textSizes[size]} text-slate-400`}>{message}</p>}
    </div>
  );
}
