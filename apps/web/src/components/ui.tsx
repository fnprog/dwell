import { Link } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { UserError } from '../data/actions';

export function PageHeader(props: {
  title: string;
  subtitle?: ReactNode;
  back?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="relative z-10 flex flex-wrap items-start justify-between gap-4 max-[900px]:gap-3.5">
      <div className="flex min-w-0 flex-col gap-1">
        {props.back && <div className="mb-1.5">{props.back}</div>}
        <h1 className="font-display text-[52px] leading-[1.02] font-extrabold tracking-[-0.035em] max-[900px]:text-[34px]">
          {props.title}
        </h1>
        {props.subtitle && <div className="mt-1 text-sm text-mu">{props.subtitle}</div>}
      </div>
      {props.action && (
        <div className="flex flex-wrap items-center gap-2.5 max-[900px]:w-full max-[900px]:[&>*]:flex-1">
          {props.action}
        </div>
      )}
    </header>
  );
}

export function Field(props: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-bold">
      <span>{props.label}</span>
      {props.children}
      {props.hint && <span className="text-xs font-normal text-mu">{props.hint}</span>}
    </label>
  );
}

export function Section(props: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[30px] leading-none font-bold tracking-[-0.025em] max-[900px]:text-[25px]">
          {props.title}
        </h2>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

export function Chip(props: { tone?: 'ok' | 'warn' | 'bad' | 'plain'; children: ReactNode }) {
  return (
    <span
      data-tone={props.tone ?? 'plain'}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-ln bg-transparent px-4 text-[13px] font-semibold whitespace-nowrap text-mu"
    >
      {props.children}
    </span>
  );
}

export function Empty(props: { children: ReactNode }) {
  return <p className="py-6 text-center text-mu">{props.children}</p>;
}

export function Loading() {
  return <p className="py-6 text-center text-mu">Loading…</p>;
}

/** Chips that set a number input, e.g. rent periods of 2, 3, 6 or 12 months. */
export function QuickPick(props: { options: number[]; value: string; onPick: (value: string) => void; unit: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Common values">
      {props.options.map((option) => (
        <button
          type="button"
          key={option}
          className={cn(
            'min-h-10 cursor-pointer rounded-full border border-ln bg-transparent px-4 text-[13px] font-semibold text-mu transition-colors hover:border-[#4b473d] hover:text-tx',
            props.value === String(option) && 'border-[#4b473d] bg-s3 text-tx',
          )}
          onClick={() => props.onPick(String(option))}
        >
          {option} {props.unit}
        </button>
      ))}
    </div>
  );
}

/**
 * Run an async action with busy and error state. Messages from `UserError`
 * are shown as written; anything else gets a generic line (and is logged).
 */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (caught) {
      if (caught instanceof UserError || (caught instanceof Error && caught.message.includes('is not a valid amount'))) {
        setError(caught.message);
      } else {
        console.error(caught);
        setError('Something went wrong saving that. Nothing was lost; please try again.');
      }
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { error, busy, run, clear: () => setError(null) };
}

export function FormError(props: { message: string | null }) {
  return props.message ? (
    <p className="text-sm text-coral" role="alert">
      {props.message}
    </p>
  ) : null;
}

export function BackLink(props: { to: string; params?: Record<string, string>; children: ReactNode }) {
  // The route table is typed; callers pass known paths.
  return (
    <Link
      to={props.to as never}
      params={props.params as never}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-mu no-underline transition-[color,gap] hover:gap-[9px] hover:text-tx"
    >
      ← {props.children}
    </Link>
  );
}

export function confirmDelete(what: string): boolean {
  return window.confirm(`Delete ${what}? This cannot be undone.`);
}
