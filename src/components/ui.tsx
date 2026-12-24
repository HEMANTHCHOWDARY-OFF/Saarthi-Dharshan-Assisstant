import React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../shared/utils';

export function BrandLogo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-label="Saarthi Dharsham Assisstant emblem"
    >
      <defs>
        <linearGradient id="tdaBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id="tdaGold" x1="32" y1="10" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#tdaBg)" />
      <rect
        x="6.5"
        y="6.5"
        width="51"
        height="51"
        rx="12.5"
        stroke="url(#tdaGold)"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="13.5" r="2.6" fill="url(#tdaGold)" />
      <path
        d="M20 19C20 31.5 22.8 41.5 32 42.5C41.2 41.5 44 31.5 44 19"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 17.5C28.8 24.5 28.4 33 32 38.5C35.6 33 35.2 24.5 32 17.5Z"
        fill="url(#tdaGold)"
      />
      <rect x="15" y="48" width="34" height="3.8" rx="1.9" fill="url(#tdaGold)" />
    </svg>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-white border border-ivory-300 rounded-2xl shadow-card',
        className
      )}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variants = {
    primary:
      'bg-maroon-700 text-white hover:bg-maroon-800 active:bg-maroon-900 border border-transparent shadow-sm',
    secondary:
      'bg-white text-sandal-900 hover:bg-ivory-200/70 active:bg-ivory-200 border border-ivory-300 shadow-sm',
    ghost:
      'bg-transparent text-sandal-600 hover:bg-ivory-200 hover:text-sandal-900 border border-transparent',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 border border-transparent shadow-sm',
    gold:
      'bg-saffron-500 text-white hover:bg-saffron-600 active:bg-saffron-700 border border-transparent shadow-sm',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-9 px-3.5 text-sm rounded-xl gap-2',
    lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 focus-ring disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    />
  );
}

export function Badge({
  children,
  className,
  variant = 'neutral',
}: {
  children: React.ReactNode;
  className?: string;
  variant?: 'neutral' | 'maroon' | 'saffron' | 'emerald' | 'rose' | 'indigo';
}) {
  const map = {
    neutral: 'bg-ivory-200 text-sandal-700 border-ivory-300',
    maroon: 'bg-maroon-50 text-maroon-700 border-maroon-200',
    saffron: 'bg-saffron-50 text-saffron-700 border-saffron-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border whitespace-nowrap',
        map[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full h-10 px-3 rounded-xl border border-ivory-300 bg-white text-sm text-sandal-900 placeholder:text-sandal-500/70 transition focus:outline-none focus:border-maroon-600 focus:ring-2 focus:ring-maroon-600/15 disabled:bg-ivory-100 disabled:text-sandal-500',
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full h-10 px-3 rounded-xl border border-ivory-300 bg-white text-sm text-sandal-900 transition focus:outline-none focus:border-maroon-600 focus:ring-2 focus:ring-maroon-600/15 disabled:bg-ivory-100 disabled:text-sandal-500',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full px-3 py-2.5 rounded-xl border border-ivory-300 bg-white text-sm text-sandal-900 placeholder:text-sandal-500/70 transition focus:outline-none focus:border-maroon-600 focus:ring-2 focus:ring-maroon-600/15 resize-none',
        className
      )}
      {...props}
    />
  );
}

export function Label({
  children,
  required,
  htmlFor,
  hint,
}: {
  children: React.ReactNode;
  required?: boolean;
  htmlFor?: string;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-xs font-semibold text-sandal-700 tracking-wide"
      >
        {children}
        {required && <span className="text-maroon-600 ml-0.5">*</span>}
      </label>
      {hint && <span className="text-[11px] text-sandal-500">{hint}</span>}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'w-full flex items-center justify-between gap-4 py-3 text-left transition',
        disabled && 'opacity-55 cursor-not-allowed'
      )}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-sandal-900">{label}</div>
        {description && (
          <div className="text-xs text-sandal-500 mt-0.5">{description}</div>
        )}
      </div>
      <span
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200',
          checked ? 'bg-maroon-700' : 'bg-ivory-400'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition duration-200',
            checked ? 'translate-x-5' : 'translate-x-0'
          )}
        />
      </span>
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-sandal-900/50 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full bg-white border border-ivory-300 rounded-2xl shadow-pop overflow-hidden animate-fade-in max-h-[88vh] flex flex-col',
          maxWidth
        )}
      >
        <div className="px-6 py-4 border-b border-ivory-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-sandal-900">{title}</h2>
            {subtitle && (
              <p className="text-xs text-sandal-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900 flex items-center justify-center text-xl leading-none transition shrink-0"
          >
            ×
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1 min-h-0">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-14 h-14 rounded-2xl bg-maroon-50 text-maroon-700 border border-maroon-100 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-bold text-sandal-900">{title}</h3>
      <p className="text-sm text-sandal-500 max-w-sm mt-1.5">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-sandal-900">{title}</h1>
        {subtitle && <p className="text-sm text-sandal-500 mt-1">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}
