import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}> = ({ children, className = '', style }) => (
  <div
    className={`rounded-xl border transition-colors ${className}`}
    style={{
      backgroundColor: 'var(--bg-surface)',
      borderColor: 'var(--border-subtle)',
      boxShadow: 'var(--shadow-sm)',
      ...style,
    }}
  >
    {children}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
      <h1
        className="text-[28px] sm:text-[32px] font-bold tracking-tight leading-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        {title}
      </h1>
      {subtitle && (
        <p className="text-[15px] mt-1.5" style={{ color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
  }
> = ({ variant = 'primary', size = 'md', className = '', style, children, ...props }) => {
  const heights: Record<ButtonSize, string> = {
    sm: 'h-9 px-3.5 text-[13px]',
    md: 'h-10 px-4 text-[14px]',
    lg: 'h-11 px-5 text-[15px]',
  };

  const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      backgroundColor: 'var(--accent-primary)',
      color: 'var(--accent-primary-contrast)',
      borderColor: 'var(--accent-primary)',
    },
    secondary: {
      backgroundColor: 'var(--bg-subtle)',
      color: 'var(--text-primary)',
      borderColor: 'var(--border-subtle)',
    },
    outline: {
      backgroundColor: 'transparent',
      color: 'var(--text-primary)',
      borderColor: 'var(--border-strong)',
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--text-secondary)',
      borderColor: 'transparent',
    },
    danger: {
      backgroundColor: 'var(--status-error-bg)',
      color: 'var(--status-error)',
      borderColor: 'var(--status-error)',
    },
  };

  return (
    <button
      {...props}
      style={{ ...variantStyles[variant], ...style }}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold transition-opacity disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed ${heights[size]} ${className}`}
    >
      {children}
    </button>
  );
};

export const Input: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & {
    label?: string;
    error?: string;
    hint?: string;
  }
> = ({ label, error, hint, id, className = '', ...props }) => {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[13px] font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...props}
        className={`w-full h-10 px-3.5 rounded-lg border text-[14px] transition-colors ${className}`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: error ? 'var(--status-error)' : 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      />
      {error && (
        <p className="text-[13px]" style={{ color: 'var(--status-error)' }}>
          {error}
        </p>
      )}
      {hint && !error && (
        <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          {hint}
        </p>
      )}
    </div>
  );
};

export const Select: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    label?: string;
  }
> = ({ label, id, className = '', children, ...props }) => {
  const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-[13px] font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        {...props}
        className={`h-10 px-3 rounded-lg border text-[14px] ${className}`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        {children}
      </select>
    </div>
  );
};

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => {
  const styles: Record<BadgeTone, React.CSSProperties> = {
    success: {
      backgroundColor: 'var(--status-success-bg)',
      color: 'var(--status-success)',
      borderColor: 'transparent',
    },
    warning: {
      backgroundColor: 'var(--status-warning-bg)',
      color: 'var(--status-warning)',
      borderColor: 'transparent',
    },
    error: {
      backgroundColor: 'var(--status-error-bg)',
      color: 'var(--status-error)',
      borderColor: 'transparent',
    },
    info: {
      backgroundColor: 'var(--accent-tint)',
      color: 'var(--accent-primary)',
      borderColor: 'transparent',
    },
    neutral: {
      backgroundColor: 'var(--bg-subtle)',
      color: 'var(--text-secondary)',
      borderColor: 'var(--border-subtle)',
    },
  };

  return (
    <span
      style={styles[tone]}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[12px] font-semibold leading-5 ${className}`}
    >
      {children}
    </span>
  );
};

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'error' | 'accent';
  featured?: boolean;
}> = ({ label, value, subtext, icon, tone = 'default', featured = false }) => {
  const valueColors: Record<string, string> = {
    default: 'var(--text-primary)',
    success: 'var(--status-success)',
    warning: 'var(--status-warning)',
    error: 'var(--status-error)',
    accent: 'var(--accent-primary)',
  };

  return (
    <Card className={featured ? 'p-5 border-2' : 'p-4'}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </span>
        {icon && <span style={{ color: valueColors[tone] }}>{icon}</span>}
      </div>
      <div
        className={`font-mono-num font-semibold mt-2 tracking-tight ${
          featured ? 'text-[28px] sm:text-[32px]' : 'text-[22px] sm:text-[24px]'
        }`}
        style={{ color: valueColors[tone] }}
      >
        {value}
      </div>
      {subtext && (
        <div className="text-[13px] mt-1.5" style={{ color: 'var(--text-secondary)' }}>
          {subtext}
        </div>
      )}
    </Card>
  );
};

export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-lg rounded-xl border p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-[18px] font-bold" style={{ color: 'var(--text-primary)' }}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg hover:opacity-80"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <Card className="p-8 text-center">
    <div className="mx-auto w-10 h-10 rounded-full flex items-center justify-center mb-3" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent-primary)' }}>
      <Info className="w-5 h-5" />
    </div>
    <h3 className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>
      {title}
    </h3>
    <p className="text-[14px] mt-1 max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </Card>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-xl border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        />
      ))}
    </div>
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="h-44 rounded-xl border"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      />
    ))}
  </div>
);

export const StatusBanner: React.FC<{
  tone: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  message: string;
}> = ({ tone, title, message }) => {
  const map = {
    info: { bg: 'var(--accent-tint)', color: 'var(--accent-primary)', Icon: Info },
    success: { bg: 'var(--status-success-bg)', color: 'var(--status-success)', Icon: CheckCircle2 },
    warning: { bg: 'var(--status-warning-bg)', color: 'var(--status-warning)', Icon: AlertCircle },
    error: { bg: 'var(--status-error-bg)', color: 'var(--status-error)', Icon: AlertCircle },
  }[tone];
  const Icon = map.Icon;
  return (
    <div
      className="rounded-xl p-4 border flex items-start gap-3 text-[14px]"
      style={{
        backgroundColor: map.bg,
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" style={{ color: map.color }} />
      <div>
        {title && (
          <div className="font-semibold mb-0.5" style={{ color: map.color }}>
            {title}
          </div>
        )}
        <div style={{ color: 'var(--text-primary)' }}>{message}</div>
      </div>
    </div>
  );
};
