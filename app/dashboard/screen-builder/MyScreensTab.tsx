'use client';

import React, { useEffect, useState } from 'react';
import { marketplaceApi, type Merchant, type ScreenLayout } from '@/lib/api/marketplace';
import {
  Check,
  Copy,
  ExternalLink,
  History,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  Rocket,
  Trash2,
} from 'lucide-react';
import Swal from 'sweetalert2';
import VersionHistoryModal from './my-screens/VersionHistoryModal';
import { escapeHtml, publishErrorMessage } from './my-screens/utils';
import { layoutAssignedDevices } from './builder/draft';

interface MyScreensTabProps {
  onEditLayout: (layoutId: string) => void;
  onCreateNew: () => void;
  /** Current merchant (from marketplaceApi.myMerchant()); used for plan usage limits. */
  merchant?: Merchant | null;
}

export default function MyScreensTab({ onEditLayout, onCreateNew, merchant }: MyScreensTabProps) {
  const [layouts, setLayouts] = useState<ScreenLayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [historyLayout, setHistoryLayout] = useState<ScreenLayout | null>(null);

  /** Fetch the screens. `silent` refreshes in place without the full loading state. */
  const load = (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    marketplaceApi
      .layouts()
      .then(setLayouts)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const maxScreens = merchant ? merchant.maxScreens || 1 : null;
  const limitReached = maxScreens !== null && !loading && layouts.length >= maxScreens;

  useEffect(() => {
    load();
  }, []);

  const copyUrl = async (url: string, id: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        // Fallback for non-HTTPS local network IPs
        const textArea = document.createElement('textarea');
        textArea.value = url;
        // Move outside of screen to make it invisible
        textArea.style.position = 'absolute';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleDelete = async (layout: ScreenLayout) => {
    const { layoutId, name } = layout;
    const isLive = layout.status === 'published';
    const result = await Swal.fire(
      isLive
        ? {
            title: 'Delete live screen?',
            text: `"${name}" is live right now. Deleting it takes the TV screen at ${liveUrl(layout)} offline immediately. This action cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, take it offline and delete',
          }
        : {
            title: 'Delete Screen?',
            text: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
          }
    );

    if (result.isConfirmed) {
      try {
        await marketplaceApi.deleteLayout(layoutId);
        setLayouts((prev) => prev.filter((l) => l.layoutId !== layoutId));
        Swal.fire({
          title: 'Deleted!',
          text: 'Your screen has been deleted.',
          icon: 'success',
          timer: 2000,
          showConfirmButton: false,
        });
      } catch (err) {
        console.error('Failed to delete layout:', err);
        Swal.fire('Error', 'Failed to delete screen. Please try again.', 'error');
      }
    }
  };

  const handlePublish = async (layout: ScreenLayout) => {
    const isUpdate = layout.status === 'published';
    const confirm = await Swal.fire({
      title: isUpdate ? 'Publish changes?' : 'Publish screen?',
      text: isUpdate
        ? `The TV showing "${layout.name}" will switch to your latest saved version.`
        : `"${layout.name}" will go live and get a public TV URL.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      confirmButtonText: isUpdate ? 'Publish changes' : 'Publish',
    });
    if (!confirm.isConfirmed) return;

    setPublishingId(layout.layoutId);
    try {
      const result = await marketplaceApi.publishLayout(layout.layoutId, {
        assignedDevices: layoutAssignedDevices(layout),
      });
      const url = result?.liveUrl || liveUrl(layout);
      Swal.fire({
        title: isUpdate ? 'Changes are live' : 'Screen is live',
        html: `<p>Your TV screen is live at:</p><p style="margin-top:8px"><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;word-break:break-all">${escapeHtml(url)}</a></p>`,
        icon: 'success',
      });
      load(true);
    } catch (err) {
      Swal.fire('Publish failed', publishErrorMessage(err), 'error');
    } finally {
      setPublishingId(null);
    }
  };

  const liveUrl = (layout: any) => {
    const isLocal = typeof window !== 'undefined' && window.location.hostname === 'localhost';
    const baseUrl = isLocal ? 'http://localhost:3000' : 'https://screen.aurify.ae';
    return `${baseUrl}/${layout.merchantSlug || 'merchant'}/${layout.screenSlug}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My Screens</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage your published and draft TV screens.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex items-center gap-3">
            {maxScreens !== null && !loading && (
              <span
                data-testid="screen-usage"
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  limitReached
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {layouts.length} of {maxScreens} screens used
              </span>
            )}
            <button
              onClick={onCreateNew}
              disabled={limitReached}
              aria-describedby={limitReached ? 'screen-limit-reason' : undefined}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              <Plus className="h-4 w-4" />
              New Screen
            </button>
          </div>
          {limitReached && (
            <p id="screen-limit-reason" className="text-xs text-amber-700">
              Your plan allows {maxScreens} {maxScreens === 1 ? 'screen' : 'screens'}. Delete a
              screen or contact support to upgrade.
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin mb-3" />
          <p className="text-sm">Loading screens...</p>
        </div>
      ) : layouts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 py-20 text-center">
          <Monitor className="h-12 w-12 text-slate-300 mb-3" />
          <p className="font-semibold text-slate-600">No screens yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Create your first TV screen in the Screen Builder.
          </p>
          <button
            onClick={onCreateNew}
            disabled={limitReached}
            className="mt-4 flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-700 transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Rocket className="h-4 w-4" />
            Open Screen Builder
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {layouts.map((layout) => {
            const url = liveUrl(layout);
            const isPublished = layout.status === 'published';
            const hasPendingChanges = isPublished && Boolean(layout.hasUnpublishedChanges);
            const isPublishing = publishingId === layout.layoutId;
            return (
              <div
                key={layout.layoutId}
                className={`overflow-hidden flex flex-col rounded-2xl border transition-all hover:shadow-md bg-white ${
                  isPublished
                    ? 'border-emerald-200 shadow-sm hover:border-emerald-300'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Card Header — shows uploaded background image or gradient fallback */}
                {(() => {
                  const bgUrl = (layout.styles as any)?.backgroundUrl as string | undefined;
                  const logoUrl = (layout.styles as any)?.logoUrl as string | undefined;
                  return (
                    <div className="relative h-36 overflow-hidden flex flex-col justify-between p-4">
                      {/* Blurred background image */}
                      {bgUrl && (
                        <img
                          src={bgUrl}
                          alt=""
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                          style={{ filter: 'blur(1px)', transform: 'scale(1.1)' }}
                        />
                      )}

                      {/* Gradient overlay — lighter if image, stronger if fallback */}
                      <div
                        className={`absolute inset-0 ${
                          bgUrl
                            ? 'bg-gradient-to-t from-black/70 via-black/25 to-black/10'
                            : isPublished
                              ? 'bg-gradient-to-br from-emerald-500 to-teal-700'
                              : 'bg-gradient-to-br from-slate-700 to-slate-900'
                        }`}
                      />

                      {/* Top row: logo + status badge */}
                      <div className="relative flex justify-between items-start z-10">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt="Logo"
                            className="h-9 w-9 rounded-xl object-contain bg-white/20 backdrop-blur-sm border border-white/30 p-1"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-md border border-white/20">
                            <Monitor className="h-4 w-4 text-white" />
                          </div>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border backdrop-blur-md ${
                            isPublished
                              ? 'bg-emerald-400/25 text-emerald-100 border-emerald-300/30'
                              : 'bg-white/10 text-white/80 border-white/20'
                          }`}
                        >
                          {layout.status}
                        </span>
                      </div>

                      {/* Bottom row: name + slug */}
                      <div className="relative z-10">
                        <h3
                          className="font-bold text-base text-white leading-tight truncate drop-shadow"
                          title={layout.name}
                        >
                          {layout.name}
                        </h3>
                        <p className="text-xs text-white/65 font-medium truncate mt-0.5">
                          /{layout.screenSlug}
                        </p>
                      </div>

                      {/* No background placeholder text */}
                      {!bgUrl && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <img
                            src={'/images/aurify-logo1.svg'}
                            alt=""
                            className="h-full w-auto object-contain opacity-5 brightness-0 grayscale"
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Info & Actions */}
                <div className="p-5 flex-1 flex flex-col">
                  {isPublished ? (
                    <div className="mb-5 flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                      <span className="text-[10px] font-bold uppercase text-slate-400">URL</span>
                      <span
                        className="flex-1 truncate text-xs text-slate-600 font-mono"
                        title={url}
                      >
                        {url}
                      </span>
                      <button
                        onClick={() => copyUrl(url, layout.layoutId)}
                        className="text-slate-400 hover:text-blue-600 transition-colors flex-shrink-0 cursor-pointer"
                        title="Copy URL"
                      >
                        {copiedId === layout.layoutId ? (
                          <Check className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="mb-5 text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      This screen is currently a draft. Publish it to get your live URL.
                    </div>
                  )}

                  {hasPendingChanges && (
                    <div className="-mt-3 mb-5 text-xs font-medium text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
                      You have saved changes that are not live yet. Publish to update the TV screen.
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onEditLayout(layout.layoutId)}
                      className="btn-secondary cursor-pointer justify-center hover:!bg-slate-100 hover:!text-blue-600 hover:!border-blue-300 transition-all"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(layout)}
                      className="btn-secondary px-3 !border-red-200 !text-red-600 hover:!bg-red-600 hover:!text-white hover:!border-red-600 cursor-pointer transition-all"
                      title="Delete Screen"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>

                    {isPublished && (
                      <button
                        onClick={() => setHistoryLayout(layout)}
                        className="btn-secondary col-span-2 cursor-pointer justify-center hover:!bg-slate-100 hover:!text-blue-600 hover:!border-blue-300 transition-all"
                      >
                        <History className="h-3.5 w-3.5" />
                        Version history
                      </button>
                    )}
                    {hasPendingChanges && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary col-span-2 justify-center !bg-blue-50 !text-blue-700 !border-blue-200 hover:!bg-blue-600 hover:!text-white hover:!border-blue-600 transition-all shadow-xs hover:shadow-md"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Live
                      </a>
                    )}
                    {!isPublished || hasPendingChanges ? (
                      <button
                        onClick={() => handlePublish(layout)}
                        disabled={publishingId !== null}
                        className="btn-primary cursor-pointer justify-center col-span-2 hover:!brightness-110 hover:!shadow-md transition-all active:scale-[0.99] disabled:cursor-not-allowed"
                      >
                        {isPublishing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Rocket className="h-3.5 w-3.5" />
                        )}
                        {isPublishing
                          ? 'Publishing...'
                          : hasPendingChanges
                            ? 'Publish Changes'
                            : 'Publish'}
                      </button>
                    ) : (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary col-span-2 justify-center !bg-blue-50 !text-blue-700 !border-blue-200 hover:!bg-blue-600 hover:!text-white hover:!border-blue-600 transition-all shadow-xs hover:shadow-md"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Live
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {historyLayout && (
        <VersionHistoryModal
          key={historyLayout.layoutId}
          layout={historyLayout}
          onClose={() => setHistoryLayout(null)}
          onRestored={() => {
            setHistoryLayout(null);
            load(true);
          }}
        />
      )}
    </div>
  );
}
