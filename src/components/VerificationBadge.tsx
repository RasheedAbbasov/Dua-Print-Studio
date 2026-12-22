import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react';
import type { VerificationReport } from '../../shared/types';

interface VerificationBadgeProps {
  report: VerificationReport;
  compact?: boolean;
}

export function VerificationBadge({ report, compact = false }: VerificationBadgeProps) {
  const [expanded, setExpanded] = useState(report.status === 'needs_review');

  const config =
    report.status === 'verified_quran'
      ? {
          icon: ShieldCheck,
          label: 'Verified Quranic Reference',
          container: 'bg-emerald-50 border-emerald-200 text-emerald-950',
          pill: 'bg-emerald-700 text-white',
          iconColor: 'text-emerald-700',
        }
      : report.status === 'verified_high'
        ? {
            icon: CheckCircle2,
            label: 'Double-Checked — High Confidence',
            container: 'bg-teal-50 border-teal-200 text-teal-950',
            pill: 'bg-teal-700 text-white',
            iconColor: 'text-teal-700',
          }
        : {
            icon: AlertTriangle,
            label: 'Please Review Before Printing',
            container: 'bg-amber-50 border-amber-300 text-amber-950',
            pill: 'bg-amber-600 text-white',
            iconColor: 'text-amber-700',
          };

  const Icon = config.icon;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${config.pill}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        {report.status === 'verified_quran'
          ? 'Quran Verified'
          : report.status === 'verified_high'
            ? 'Double-Checked'
            : 'Review'}
      </span>
    );
  }

  return (
    <div className={`rounded-2xl border p-4 ${config.container}`}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Icon className={`w-6 h-6 shrink-0 ${config.iconColor}`} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sm sm:text-base">{config.label}</span>
              <span className="text-xs font-semibold opacity-75">
                {report.confidence}% confidence
              </span>
            </div>
            <p className="text-xs sm:text-sm opacity-85 mt-0.5 line-clamp-2">{report.summary}</p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 shrink-0 opacity-60" />
        ) : (
          <ChevronDown className="w-5 h-5 shrink-0 opacity-60" />
        )}
      </button>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-current/15 space-y-2 text-sm">
          {report.canonicalSourceUsed && (
            <p className="text-xs font-medium">
              Matched against canonical Uthmani Quran text &amp;{' '}
              <span className="font-semibold">{report.canonicalEdition || 'official'}</span>{' '}
              translation.
            </p>
          )}
          {report.screenshotTranslationMatch === 'matches' && (
            <p className="text-xs font-medium">
              Screenshot translation check: matches the verified meaning.
            </p>
          )}
          {report.screenshotTranslationMatch === 'minor_diff' && (
            <p className="text-xs font-medium">
              Screenshot translation check: minor wording differences found (compare below).
            </p>
          )}
          {report.screenshotTranslationMatch === 'major_diff' && (
            <p className="text-xs font-bold text-amber-900">
              Screenshot translation check: important difference detected — please inspect below!
            </p>
          )}
          {report.issues.length > 0 && (
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
              {report.issues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
