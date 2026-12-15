import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  CreditCard,
  QrCode,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { FundingSource, TransactionType } from '../types';

const FUNDING_SOURCE_STYLES: Record<
  FundingSource,
  {
    badge: string;
    icon: typeof Banknote;
    shortLabelId: string;
    shortLabelEn: string;
  }
> = {
  Tunai: {
    badge:
      'border-teal-200/90 bg-teal-50/90 text-teal-800 dark:border-teal-800/70 dark:bg-teal-950/50 dark:text-teal-300',
    icon: Banknote,
    shortLabelId: 'Tunai',
    shortLabelEn: 'Cash',
  },
  'QRIS / E-Wallet': {
    badge:
      'border-blue-200/90 bg-blue-50/90 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-sky-300',
    icon: QrCode,
    shortLabelId: 'QRIS / E-Wallet',
    shortLabelEn: 'QRIS / E-Wallet',
  },
  'Transfer Bank': {
    badge:
      'border-indigo-200/90 bg-indigo-50/90 text-indigo-800 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300',
    icon: Building2,
    shortLabelId: 'Transfer Bank',
    shortLabelEn: 'Bank Transfer',
  },
  'Kartu Debit/Kredit': {
    badge:
      'border-sky-200/90 bg-sky-50/90 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300',
    icon: CreditCard,
    shortLabelId: 'Kartu',
    shortLabelEn: 'Card',
  },
};

export function FundingSourceBadge({
  source,
  compact = false,
}: {
  source: FundingSource;
  compact?: boolean;
}) {
  const { language, tFunding } = useLanguage();
  const style = FUNDING_SOURCE_STYLES[source] ?? FUNDING_SOURCE_STYLES.Tunai;
  const Icon = style.icon;
  const label = compact
    ? language === 'en'
      ? style.shortLabelEn
      : style.shortLabelId
    : tFunding(source);

  return (
    <span
      data-testid="funding-source-badge"
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${style.badge}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function TransactionTypeBadge({ type }: { type: TransactionType }) {
  const { tType } = useLanguage();
  if (type === 'Pemasukan') {
    return (
      <span
        data-testid="transaction-type-badge"
        className="inline-flex items-center gap-0.5 rounded-md border border-emerald-200/90 bg-emerald-50/90 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300"
      >
        <ArrowDownLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{tType(type)}</span>
      </span>
    );
  }
  return (
    <span
      data-testid="transaction-type-badge"
      className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
    >
      <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{tType(type)}</span>
    </span>
  );
}
