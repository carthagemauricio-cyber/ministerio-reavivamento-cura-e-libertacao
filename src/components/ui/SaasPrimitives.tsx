import React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';

export type SaasButtonVariant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger';
export type SaasButtonSize = 'sm' | 'md';

interface SaasButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: SaasButtonVariant;
  size?: SaasButtonSize;
  loading?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}

const BUTTON_VARIANTS: Record<SaasButtonVariant, string> = {
  primary: 'bg-[#9A6F18] hover:bg-[#7F5A10] text-white border border-transparent shadow-xs',
  secondary: 'bg-white hover:bg-[#FAF8F4] text-[#1F1B16] border border-[#E8E1D2] hover:border-[#C69736]',
  dark: 'bg-[#1F1B16] hover:bg-[#332C24] text-white border border-transparent',
  ghost: 'bg-transparent hover:bg-[#FAF8F4] text-[#5E5649] hover:text-[#1F1B16] border border-transparent',
  danger: 'bg-white hover:bg-rose-50 text-[#BE123C] border border-rose-200 hover:border-rose-300',
};

const BUTTON_SIZES: Record<SaasButtonSize, string> = {
  sm: 'min-h-[32px] px-2.5 py-1 text-[11.5px] rounded-lg gap-1.5',
  md: 'min-h-[36px] px-3.5 py-1.5 text-xs rounded-lg gap-1.5',
};

export function SaasButton({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon: Icon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: SaasButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : Icon ? (
        <Icon className="w-3.5 h-3.5 shrink-0" />
      ) : null}
      {children}
    </button>
  );
}

interface SaasCardProps {
  children: React.ReactNode;
  className?: string;
}

export function SaasCard({ children, className = '' }: SaasCardProps) {
  return (
    <div className={`bg-white border border-[#E8E1D2] rounded-xl shadow-[0_1px_4px_rgba(31,27,22,0.03)] ${className}`}>
      {children}
    </div>
  );
}

interface SaasStatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'gold' | 'info';
  icon?: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
  className?: string;
}

const STAT_TONES: Record<NonNullable<SaasStatCardProps['tone']>, string> = {
  default: 'text-[#1F1B16]',
  success: 'text-[#15803D]',
  warning: 'text-[#B45309]',
  danger: 'text-[#B91C1C]',
  gold: 'text-[#9A6F18]',
  info: 'text-[#1D4ED8]',
};

export function SaasStatCard({
  label,
  value,
  helper,
  tone = 'default',
  icon: Icon,
  onClick,
  className = '',
}: SaasStatCardProps) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[11px] font-medium text-[#5E5649] truncate">{label}</span>
        {Icon && <Icon className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />}
      </div>
      <p className={`mt-1 font-mono text-lg sm:text-xl font-semibold tabular-nums leading-tight truncate ${STAT_TONES[tone]}`}>
        {value}
      </p>
      {helper && <p className="mt-0.5 text-[10.5px] text-[#7D7465] truncate">{helper}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left bg-white border border-[#E8E1D2] hover:border-[#C69736] rounded-xl p-3 transition-colors shadow-[0_1px_3px_rgba(31,27,22,0.03)] ${className}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={`bg-white border border-[#E8E1D2] rounded-xl p-3 shadow-[0_1px_3px_rgba(31,27,22,0.03)] ${className}`}>
      {inner}
    </div>
  );
}

interface SaasSectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function SaasSectionHeader({ title, subtitle, action }: SaasSectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <div className="min-w-0">
        <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16] leading-tight truncate">
          {title}
        </h2>
        {subtitle && <p className="text-xs text-[#5E5649] mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-1.5 shrink-0">{action}</div>}
    </div>
  );
}

interface SaasEmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function SaasEmptyState({ icon: Icon, title, description, action }: SaasEmptyStateProps) {
  return (
    <div className="bg-white border border-[#E8E1D2] rounded-xl px-5 py-8 text-center space-y-2">
      <div className="w-10 h-10 rounded-xl bg-[#FAF8F4] border border-[#E8E1D2] text-[#9A6F18] flex items-center justify-center mx-auto">
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-sm font-semibold text-[#1F1B16]">{title}</p>
      {description && <p className="text-xs text-[#5E5649] max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export interface SaasSegmentItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number;
}

interface SaasSegmentedTabsProps<T extends string> {
  items: SaasSegmentItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}

export function SaasSegmentedTabs<T extends string>({
  items,
  activeId,
  onChange,
  className = '',
}: SaasSegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 overflow-x-auto pb-0.5 bg-[#FAF8F4] border border-[#E8E1D2] p-1 rounded-xl ${className}`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[32px] ${
              active
                ? 'bg-white text-[#9A6F18] font-semibold border border-[#E5D4AC] shadow-xs'
                : 'text-[#5E5649] hover:text-[#1F1B16] border border-transparent'
            }`}
          >
            {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#9A6F18]' : 'text-[#7D7465]'}`} />}
            <span>{item.label}</span>
            {typeof item.count === 'number' && item.count > 0 && (
              <span className={`font-mono text-[10px] font-bold tabular-nums ${active ? 'text-[#9A6F18]' : 'text-[#7D7465]'}`}>
                ({item.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface SaasConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SaasConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  loading = false,
  onConfirm,
  onCancel,
}: SaasConfirmDialogProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saas-confirm-title"
    >
      <div className="bg-white border border-[#E8E1D2] rounded-xl max-w-md w-full p-4 space-y-3 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#BE123C] shrink-0" />
            <h3 id="saas-confirm-title" className="font-serif text-lg font-semibold text-[#1F1B16]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-[#5E5649] hover:bg-[#FAF8F4]"
            aria-label={cancelLabel}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-[#5E5649] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2 pt-1">
          <SaasButton variant="secondary" size="sm" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </SaasButton>
          <SaasButton
            variant="danger"
            size="sm"
            loading={loading}
            onClick={onConfirm}
            className="!bg-[#BE123C] !text-white !border-[#BE123C] hover:!bg-[#9F1239]"
          >
            {confirmLabel}
          </SaasButton>
        </div>
      </div>
    </div>
  );
}
