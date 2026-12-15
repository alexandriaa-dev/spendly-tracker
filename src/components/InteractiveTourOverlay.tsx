import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { PageRoute } from '../types';
import { TOUR_STEPS } from '../utils/tourData';

interface InteractiveTourOverlayProps {
  isActive: boolean;
  stepIndex: number;
  activePage: PageRoute;
  onStepChange: (nextStep: number) => void;
  onNavigate: (page: PageRoute) => void;
  onSkip: () => void;
  onFinish: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PADDING = 8;
const TOOLTIP_MAX_WIDTH = 360;

function findVisibleTarget(selector: string, mobileSelector?: string): HTMLElement | null {
  const candidates: string[] = [];
  if (typeof window !== 'undefined' && window.innerWidth < 1024 && mobileSelector) {
    candidates.push(mobileSelector, selector);
  } else {
    candidates.push(selector);
    if (mobileSelector) candidates.push(mobileSelector);
  }

  for (const sel of candidates) {
    const nodes = document.querySelectorAll<HTMLElement>(sel);
    for (const el of Array.from(nodes)) {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (
        rect.width > 4 &&
        rect.height > 4 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden'
      ) {
        return el;
      }
    }
  }
  return null;
}

export function InteractiveTourOverlay({
  isActive,
  stepIndex,
  activePage,
  onStepChange,
  onNavigate,
  onSkip,
  onFinish,
}: InteractiveTourOverlayProps) {
  const { t } = useLanguage();
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1440, height: 900 });

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Ensure the correct page is displayed for the active tour step
  useEffect(() => {
    if (!isActive) return;
    if (activePage !== step.page) {
      onNavigate(step.page);
    }
  }, [isActive, step.page, activePage, onNavigate]);

  const measureTarget = useCallback(
    (shouldScroll: boolean) => {
      if (!isActive || typeof window === 'undefined') return;
      setViewport({ width: window.innerWidth, height: window.innerHeight });

      const el = findVisibleTarget(step.targetSelector, step.mobileTargetSelector);
      if (!el) {
        setTargetRect(null);
        return;
      }

      if (shouldScroll) {
        const rectBefore = el.getBoundingClientRect();
        const isOutOfView =
          rectBefore.top < 72 || rectBefore.bottom > window.innerHeight - 96;
        if (isOutOfView) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }

      const rect = el.getBoundingClientRect();
      setTargetRect({
        top: Math.max(8, rect.top - SPOTLIGHT_PADDING),
        left: Math.max(8, rect.left - SPOTLIGHT_PADDING),
        width: Math.min(window.innerWidth - 16, rect.width + SPOTLIGHT_PADDING * 2),
        height: Math.min(window.innerHeight - 16, rect.height + SPOTLIGHT_PADDING * 2),
      });
    },
    [isActive, step.targetSelector, step.mobileTargetSelector]
  );

  // Measure on step / page change and after smooth scroll settles
  useEffect(() => {
    if (!isActive) return;
    const t1 = window.setTimeout(() => measureTarget(true), 80);
    const t2 = window.setTimeout(() => measureTarget(false), 360);
    const t3 = window.setTimeout(() => measureTarget(false), 700);

    const handleReposition = () => measureTarget(false);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isActive, stepIndex, activePage, measureTarget]);

  // Keyboard navigation (Escape to skip)
  useEffect(() => {
    if (!isActive) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onSkip();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, onSkip]);

  if (!isActive) return null;

  const stepCopy = t.tour.steps[step.id];
  const tooltipWidth = Math.min(TOOLTIP_MAX_WIDTH, viewport.width - 24);
  const estimatedTooltipHeight = 228;

  // Smartly position tooltip card around the spotlight cutout within viewport bounds
  let tooltipTop = Math.max(68, Math.round((viewport.height - estimatedTooltipHeight) / 2));
  let tooltipLeft = Math.max(12, Math.round((viewport.width - tooltipWidth) / 2));

  if (targetRect) {
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = viewport.width - (targetRect.left + targetRect.width);
    const isTallTarget = targetRect.height > viewport.height * 0.52;

    if (viewport.width >= 1024 && targetRect.width < 320 && spaceRight >= tooltipWidth + 24) {
      // Sidebar item -> place neatly to the right of sidebar
      tooltipLeft = targetRect.left + targetRect.width + 16;
      tooltipTop = Math.min(
        Math.max(68, targetRect.top - 12),
        viewport.height - estimatedTooltipHeight - 16
      );
    } else if (!isTallTarget && spaceBelow >= estimatedTooltipHeight + 16) {
      tooltipTop = targetRect.top + targetRect.height + 14;
      tooltipLeft = Math.min(
        Math.max(12, targetRect.left),
        viewport.width - tooltipWidth - 12
      );
    } else if (!isTallTarget && spaceAbove >= estimatedTooltipHeight + 64) {
      tooltipTop = Math.max(64, targetRect.top - estimatedTooltipHeight - 14);
      tooltipLeft = Math.min(
        Math.max(12, targetRect.left),
        viewport.width - tooltipWidth - 12
      );
    } else if (viewport.width >= 1024) {
      // Tall desktop spotlight (Dashboard summary or History table) -> anchor cleanly at bottom-right
      tooltipTop = Math.max(68, viewport.height - estimatedTooltipHeight - 24);
      tooltipLeft = Math.max(12, viewport.width - tooltipWidth - 24);
    } else {
      // Mobile fallback -> anchor cleanly above bottom navigation bar
      tooltipTop = Math.max(68, viewport.height - estimatedTooltipHeight - 76);
      tooltipLeft = Math.max(12, Math.round((viewport.width - tooltipWidth) / 2));
    }
  }

  return (
    <div
      data-testid="interactive-tour-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-step-title"
      className="fixed inset-0 z-50 pointer-events-none"
    >
      {/* Top Preview Mode Banner (top-right on desktop so it never overlaps page eyebrow) */}
      <div
        data-testid="tour-preview-banner"
        className="pointer-events-auto fixed top-3 left-1/2 z-[60] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-blue-200 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-blue-900 shadow-lg backdrop-blur-md lg:right-6 lg:left-auto lg:translate-x-0 dark:border-sky-800/70 dark:bg-slate-900/95 dark:text-sky-100"
      >
        <Compass className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-sky-400" aria-hidden="true" />
        <span className="truncate">{t.tour.bannerText}</span>
        <button
          type="button"
          onClick={onSkip}
          className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span>{t.tour.bannerExit}</span>
        </button>
      </div>

      {/* Click-blocking backdrop + crisp spotlight cutout */}
      {targetRect ? (
        <>
          <div className="pointer-events-auto fixed inset-0 bg-transparent" aria-hidden="true" />
          <div
            data-testid="tour-spotlight-cutout"
            aria-hidden="true"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
            }}
            className="pointer-events-none fixed z-[52] rounded-2xl ring-2 ring-blue-500 transition-all duration-300 ease-out dark:ring-sky-400"
          />
        </>
      ) : (
        <div
          className="pointer-events-auto fixed inset-0 z-[51] bg-slate-950/60 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}

      {/* Floating Tooltip Card */}
      <div
        data-testid="tour-tooltip-card"
        style={{
          top: `${tooltipTop}px`,
          left: `${tooltipLeft}px`,
          width: `${tooltipWidth}px`,
        }}
        className="pointer-events-auto fixed z-[55] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xl transition-all duration-300 ease-out dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            data-testid="tour-step-counter"
            className="inline-flex items-center rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-700 tabular-nums dark:bg-blue-950/70 dark:text-sky-300"
          >
            {stepIndex + 1} / {TOUR_STEPS.length}
          </span>

          <button
            type="button"
            onClick={onSkip}
            aria-label={t.common.skip}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mini Progress Dots */}
        <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1 flex-1 rounded-full transition-colors ${
                idx <= stepIndex
                  ? 'bg-blue-600 dark:bg-sky-400'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <h2
          id="tour-step-title"
          className="mt-3.5 text-base font-bold tracking-tight text-slate-900 dark:text-white"
        >
          {stepCopy.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {stepCopy.description}
        </p>

        {/* Action Controls */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <button
            type="button"
            data-testid="tour-skip-btn"
            onClick={onSkip}
            className="inline-flex min-h-[36px] items-center rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {t.common.skip}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                data-testid="tour-back-btn"
                onClick={() => onStepChange(stepIndex - 1)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.common.back}</span>
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                data-testid="tour-next-btn"
                onClick={() => onStepChange(stepIndex + 1)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                <span>{t.common.next}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="tour-finish-btn"
                onClick={onFinish}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.common.finish}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
