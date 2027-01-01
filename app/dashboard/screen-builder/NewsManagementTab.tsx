'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { marketplaceApi, type MerchantNews } from '@/lib/api/marketplace';
import { Bell, Calendar, Loader2, Megaphone, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { Select, MenuItem } from '@mui/material';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';

/**
 * The single News Management implementation. It is rendered:
 *  - standalone by /dashboard/news-management (wrapped in DashboardShell),
 *  - as the "News Management" tab of /dashboard/screen-builder,
 *  - embedded (isEmbedded + onUpdate) inside the Screen Builder editor.
 */

const TYPES = [
  { key: 'Market News', color: 'bg-blue-100 text-blue-700' },
  { key: 'Promotions', color: 'bg-purple-100 text-purple-700' },
  { key: 'Offers', color: 'bg-emerald-100 text-emerald-700' },
  { key: 'Announcements', color: 'bg-blue-100 text-blue-700' },
  { key: 'Events', color: 'bg-pink-100 text-pink-700' },
];

const PLACEMENTS = [
  { key: 'Bottom Ticker', label: 'Bottom Ticker' },
  { key: 'Top Ticker', label: 'Top Ticker' },
  { key: 'Popup', label: 'Popup' },
  { key: 'Slider', label: 'Slider' },
];

const typeColor = (type: string) =>
  TYPES.find((t) => t.key === type)?.color || 'bg-slate-100 text-slate-700';

const defaultForm = {
  title: '',
  content: '',
  type: 'Announcements',
  priority: 1,
  active: true,
  placement: 'Bottom Ticker',
  startDate: '',
  endDate: '',
};

type NewsForm = typeof defaultForm;

/** The API returns ISO dates; <input type="date"> needs YYYY-MM-DD. */
type NewsWithDates = MerchantNews & { startDate?: string | null; endDate?: string | null };
const toDateInput = (value?: string | null) => (value ? String(value).slice(0, 10) : '');

const formFromItem = (item: NewsWithDates): NewsForm => ({
  title: item.title || '',
  content: item.content || '',
  type: item.type || defaultForm.type,
  priority: item.priority || defaultForm.priority,
  active: item.active ?? true,
  placement: item.placement || defaultForm.placement,
  startDate: toDateInput(item.startDate),
  endDate: toDateInput(item.endDate),
});

const selectSx = {
  borderRadius: '0.75rem',
  height: '42px',
  fontSize: '0.875rem',
  backgroundColor: '#fff',
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#e2e8f0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#cbd5e1' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: '#3b82f6',
    borderWidth: '1px',
  },
};

export default function NewsManagementTab({
  isEmbedded = false,
  onUpdate,
}: {
  isEmbedded?: boolean;
  onUpdate?: () => void;
}) {
  const [items, setItems] = useState<MerchantNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<NewsForm>(defaultForm);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(
    () =>
      marketplaceApi
        .news()
        .then(setItems)
        .catch((err) => {
          toast.dismiss();
          toast.error(err instanceof Error ? err.message : 'Failed to load news');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setForm(defaultForm);
    setEditingId(null);
    setShowForm(false);
  };

  const toggleForm = () => {
    if (showForm) resetForm();
    else setShowForm(true);
  };

  const startEdit = (item: MerchantNews) => {
    setForm(formFromItem(item));
    setEditingId(item._id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async () => {
    if (!form.title.trim() && !form.content.trim()) {
      toast.dismiss();
      toast.error('Either title or content is required.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      toast.dismiss();
      toast.error('End date cannot be before the start date.');
      return;
    }
    setSaving(true);
    try {
      await marketplaceApi.saveNews(form, editingId || undefined);
      const wasEditing = Boolean(editingId);
      resetForm();
      await load();
      if (onUpdate) onUpdate();
      toast.dismiss();
      toast.success(
        wasEditing ? 'News item updated successfully.' : 'News item added successfully.'
      );
    } catch (err) {
      toast.dismiss();
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (item: MerchantNews) => {
    const result = await Swal.fire({
      title: 'Delete News Item?',
      text: `Are you sure you want to delete "${item.title || 'this news item'}"? It will be removed from your TV screens.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, delete it!',
    });
    if (!result.isConfirmed) return;

    try {
      await marketplaceApi.deleteNews(item._id);
      if (editingId === item._id) resetForm();
      await load();
      if (onUpdate) onUpdate();
      toast.dismiss();
      toast.success('News item deleted successfully.');
    } catch (err) {
      toast.dismiss();
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all';
  const labelClass = 'block mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500';

  return (
    <div className={isEmbedded ? 'space-y-4' : 'space-y-6'}>
      {/* Header */}
      {!isEmbedded && (
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-600 mb-1.5">
              <Megaphone className="h-3.5 w-3.5" />
              Ticker & Announcements
            </div>
            <h1 className="text-2xl font-bold text-slate-900">News Management</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Control news tickers, promotions and announcements shown on your TV screens.
            </p>
          </div>
          <button type="button" onClick={toggleForm} className="btn-primary">
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Cancel' : 'Add News'}
          </button>
        </div>
      )}

      {isEmbedded && (
        <button type="button" onClick={toggleForm} className="btn-secondary w-full">
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Cancel' : 'Add News Item'}
        </button>
      )}

      <div className={`grid gap-6 ${isEmbedded ? 'grid-cols-1' : 'xl:grid-cols-[420px_1fr]'}`}>
        {/* Form Panel */}
        {showForm && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 font-bold text-slate-900">
              {editingId ? (
                <Pencil className="h-4 w-4 text-blue-500" />
              ) : (
                <Plus className="h-4 w-4 text-blue-500" />
              )}
              {editingId ? 'Edit News Item' : 'Create News Item'}
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="news-title" className={labelClass}>
                  Title
                </label>
                <input
                  id="news-title"
                  className={inputClass}
                  placeholder="e.g. Gold prices rally today"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="news-content" className={labelClass}>
                  Content
                </label>
                <textarea
                  id="news-content"
                  className={`${inputClass} resize-none`}
                  rows={3}
                  placeholder="Full announcement text..."
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Type</label>
                  <Select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as string })}
                    displayEmpty
                    fullWidth
                    size="small"
                    inputProps={{ 'aria-label': 'Type' }}
                    sx={selectSx}
                  >
                    <MenuItem value="" disabled>
                      Select type
                    </MenuItem>
                    {TYPES.map((t) => (
                      <MenuItem key={t.key} value={t.key}>
                        {t.key}
                      </MenuItem>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className={labelClass}>Placement</label>
                  <Select
                    value={form.placement}
                    onChange={(e) => setForm({ ...form, placement: e.target.value as string })}
                    displayEmpty
                    fullWidth
                    size="small"
                    inputProps={{ 'aria-label': 'Placement' }}
                    sx={selectSx}
                  >
                    <MenuItem value="" disabled>
                      Select placement
                    </MenuItem>
                    {PLACEMENTS.map((p) => (
                      <MenuItem key={p.key} value={p.key}>
                        {p.label}
                      </MenuItem>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <label htmlFor="news-priority" className={labelClass}>
                  Priority (higher shows first)
                </label>
                <input
                  id="news-priority"
                  type="number"
                  min="1"
                  max="10"
                  className={inputClass}
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="news-start" className={labelClass}>
                    <Calendar className="inline h-3 w-3 mr-1" />
                    Start Date
                  </label>
                  <input
                    id="news-start"
                    type="date"
                    className={inputClass}
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="news-end" className={labelClass}>
                    <Calendar className="inline h-3 w-3 mr-1" />
                    End Date
                  </label>
                  <input
                    id="news-end"
                    type="date"
                    className={inputClass}
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  />
                </div>
              </div>
              {/* Active Toggle */}
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Active</p>
                  <p className="text-xs text-slate-400">Show this item on TV screens</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Active"
                  aria-checked={form.active}
                  onClick={() => setForm((prev) => ({ ...prev, active: !prev.active }))}
                  className={`relative h-6 w-11 rounded-full transition-all ${form.active ? 'bg-blue-600' : 'bg-slate-300'}`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${form.active ? 'left-6' : 'left-1'}`}
                  />
                </button>
              </div>

              <button type="button" onClick={save} disabled={saving} className="btn-primary w-full">
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? 'Saving...' : 'Save News Item'}
              </button>
            </div>
          </div>
        )}

        {/* News Queue */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <Bell className="h-4 w-4 text-blue-500" />
              Ticker Queue
              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-700">
                {items.length}
              </span>
            </h2>
          </div>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin mb-2" />
              <p className="text-sm">Loading news...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 py-16 text-center">
              <Bell className="h-10 w-10 text-slate-300 mb-3" />
              <p className="font-semibold text-slate-500">No news items yet</p>
              <p className="mt-1 text-sm text-slate-400">
                Add your first announcement using the button above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items
                .slice()
                .sort((a, b) => b.priority - a.priority)
                .map((item: NewsWithDates) => {
                  const start = toDateInput(item.startDate);
                  const end = toDateInput(item.endDate);
                  return (
                    <article
                      key={item._id}
                      className={`relative overflow-hidden rounded-2xl border bg-white p-4 transition-all hover:shadow-sm ${
                        item.active ? 'border-slate-200' : 'border-slate-100 opacity-60'
                      }`}
                    >
                      {/* Priority indicator */}
                      <div
                        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl"
                        style={{
                          background:
                            item.priority >= 3
                              ? '#3051bb'
                              : item.priority === 2
                                ? '#60a5fa'
                                : '#94a3b8',
                        }}
                      />
                      <div className="pl-3">
                        <div className="mb-2 flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${typeColor(item.type)}`}
                            >
                              {item.type}
                            </span>
                            {item.placement && (
                              <span className="rounded-full border border-slate-100 bg-slate-50 px-2.5 py-0.5 text-[10px] font-medium text-slate-500">
                                {item.placement}
                              </span>
                            )}
                            {!item.active && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-400">
                                Inactive
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <span className="text-[10px] font-bold text-slate-400">
                              P{item.priority}
                            </span>
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              className="p-1 rounded text-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title="Edit news item"
                              aria-label={`Edit ${item.title || 'news item'}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteItem(item)}
                              className="p-1 rounded text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Delete news item"
                              aria-label={`Delete ${item.title || 'news item'}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        {item.title && (
                          <h3 className="font-semibold text-slate-900">{item.title}</h3>
                        )}
                        {item.content && (
                          <p className="mt-1 text-sm text-slate-500 line-clamp-2">{item.content}</p>
                        )}
                        {(start || end) && (
                          <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                            <Calendar className="h-3 w-3" />
                            {start || '…'} – {end || '…'}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
