'use client';

import React, { useEffect, useState } from 'react';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import Swal from 'sweetalert2';
import { marketplaceApi, type LayoutVersion, type ScreenLayout } from '@/lib/api/marketplace';

interface VersionHistoryModalProps {
  layout: ScreenLayout;
  onClose: () => void;
  /** Called after a version was restored into the working copy. */
  onRestored: (updated: ScreenLayout) => void;
}

export function formatVersionDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function VersionHistoryModal({
  layout,
  onClose,
  onRestored,
}: VersionHistoryModalProps) {
  const [versions, setVersions] = useState<LayoutVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);

  useEffect(() => {
    // The modal is mounted per layout, so the initial state already says "loading".
    let cancelled = false;
    marketplaceApi
      .layoutVersions(layout.layoutId)
      .then((data) => {
        if (!cancelled) setVersions(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Failed to load version history.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [layout.layoutId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Escape on a SweetAlert dialog (e.g. the restore confirmation) only closes that dialog.
      const swalOpen = typeof Swal.isVisible === 'function' && Swal.isVisible();
      if (e.key === 'Escape' && restoringVersion === null && !swalOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, restoringVersion]);

  const handleRestore = async (entry: LayoutVersion) => {
    const confirm = await Swal.fire({
      title: `Restore version ${entry.version}?`,
      text: `Your current saved edits to "${layout.name}" will be replaced by version ${entry.version}. The TV keeps showing the live version until you publish.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Restore',
    });
    if (!confirm.isConfirmed) return;

    setRestoringVersion(entry.version);
    try {
      const updated = await marketplaceApi.restoreLayoutVersion(layout.layoutId, entry.version);
      onRestored(updated);
      Swal.fire({
        title: `Version ${entry.version} restored`,
        text: 'The restored version is saved but not live yet. Publish the screen to show it on the TV.',
        icon: 'success',
      });
    } catch (err) {
      Swal.fire(
        'Restore failed',
        (err instanceof Error && err.message) ||
          'Could not restore this version. Please try again.',
        'error'
      );
    } finally {
      setRestoringVersion(null);
    }
  };

  const titleId = `version-history-title-${layout.layoutId}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && restoringVersion === null) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 id={titleId} className="flex items-center gap-2 text-base font-bold text-slate-900">
              <History className="h-4 w-4 text-blue-600" />
              Version history
            </h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              Published versions of &quot;{layout.name}&quot;
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={restoringVersion !== null}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 cursor-pointer disabled:cursor-not-allowed"
            aria-label="Close version history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
              <Loader2 className="mb-2 h-6 w-6 animate-spin" />
              <p className="text-sm">Loading versions...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : versions.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No published versions yet. Publish this screen to start its history.
            </p>
          ) : (
            <ul className="space-y-2">
              {versions.map((entry, index) => (
                <li
                  key={entry.version}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                >
                  <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-blue-50 px-2 text-xs font-bold text-blue-700">
                    v{entry.version}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-800">
                      <span className="truncate">{entry.name}</span>
                      {index === 0 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Latest
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {formatVersionDate(entry.createdAt)} · /{entry.screenSlug}
                      {entry.theme ? ` · ${entry.theme}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => handleRestore(entry)}
                    disabled={restoringVersion !== null}
                    className="btn-secondary cursor-pointer px-3 text-xs hover:!border-blue-300 hover:!text-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                    aria-label={`Restore version ${entry.version}`}
                  >
                    {restoringVersion === entry.version ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
