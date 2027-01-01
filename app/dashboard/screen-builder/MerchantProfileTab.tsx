'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { marketplaceApi, type Merchant } from '@/lib/api/marketplace';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit2,
  Facebook,
  Globe,
  Instagram,
  LayoutDashboard,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  Palette,
  Phone,
  Plus,
  Rocket,
  Save,
  Smartphone,
  Trash2,
  X,
  XCircle,
  Youtube,
} from 'lucide-react';
import { Select, MenuItem } from '@mui/material';

/**
 * The single Merchant Profile implementation. It is rendered standalone by
 * /dashboard/merchant-profile (wrapped in DashboardShell) and as the "profile" tab of
 * /dashboard/screen-builder.
 *
 * - No merchant yet  -> 3-step registration wizard (POST /merchant/register).
 * - Existing merchant -> profile editor (PUT /profile), which saves company details, slug,
 *   contact info, branding, social links, business hours and branches.
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BUSINESS_TYPES = [
  'Jewellery Shop',
  'Bullion Dealer',
  'Gold Trader',
  'Silver Trader',
  'Precious Metal Dealer',
  'Pawn Shop',
  'Luxury Retailer',
  'Other',
];

const FONT_FAMILIES = [
  'Inter',
  'Roboto',
  'Poppins',
  'DM Sans',
  'Playfair Display',
  'Cinzel',
  'Cairo',
  'Montserrat',
];

const defaultBranding = {
  primaryColor: '#d4a017',
  secondaryColor: '#111827',
  accentColor: '#38bdf8',
  fontFamily: 'Inter',
};

type Branding = typeof defaultBranding;
type ColorKey = Exclude<keyof Branding, 'fontFamily'>;

const defaultServices = { tvDisplay: true, mobileApp: false, website: false };

const SERVICE_CARDS = [
  {
    key: 'tvDisplay',
    icon: Monitor,
    title: 'TV Display Solution',
    description: 'Live gold & silver rates on showroom TVs',
  },
  {
    key: 'mobileApp',
    icon: Smartphone,
    title: 'Mobile Application',
    description: 'Custom branded app for your customers',
  },
  {
    key: 'website',
    icon: Globe,
    title: 'Website Development',
    description: 'Professional website for your business',
  },
];

const STEPS = [
  { id: 1, label: 'Company Info' },
  { id: 2, label: 'Services' },
  { id: 3, label: 'Branding' },
];

const TikTokIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} fill-current`}>
    <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.81 1.54V6.78a4.87 4.87 0 01-1.04-.09z" />
  </svg>
);

const SOCIAL_CONFIGS = [
  {
    key: 'facebook',
    icon: Facebook,
    label: 'Facebook',
    placeholder: 'https://facebook.com/yourpage',
    color: 'text-blue-600',
  },
  {
    key: 'instagram',
    icon: Instagram,
    label: 'Instagram',
    placeholder: 'https://instagram.com/yourhandle',
    color: 'text-pink-500',
  },
  {
    key: 'linkedin',
    icon: Linkedin,
    label: 'LinkedIn',
    placeholder: 'https://linkedin.com/company/yourco',
    color: 'text-blue-700',
  },
  {
    key: 'youtube',
    icon: Youtube,
    label: 'YouTube',
    placeholder: 'https://youtube.com/@yourchannel',
    color: 'text-red-500',
  },
  {
    key: 'tiktok',
    icon: TikTokIcon,
    label: 'TikTok',
    placeholder: 'https://tiktok.com/@yourhandle',
    color: 'text-slate-700',
  },
];

const HOURS_CONFIG = [
  { key: 'mondayFriday', label: 'Monday – Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
];

const RESERVED_SLUGS = [
  'admin',
  'api',
  'assets',
  'static',
  'login',
  'logout',
  'register',
  'screen',
  'builder',
  'dashboard',
  'preview',
  'settings',
  'support',
  'help',
  'favicon.ico',
  'robots.txt',
];

type BranchItem = { name: string; city?: string; address?: string; phone?: string };

type ProfileState = {
  about?: string;
  website?: string;
  address?: string;
  banner?: string;
  branches?: BranchItem[];
  socialLinks?: Record<string, string>;
  businessHours?: Record<string, string>;
};

/** The API returns more merchant fields than the shared Merchant type declares. */
type MerchantRecord = Merchant & { businessType?: string };

type Notice = { type: 'success' | 'error'; text: string } | null;

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all';

const labelClass = 'block mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500';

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

const cleanSlug = (raw: string) =>
  raw
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

// ---------------------------------------------------------------------------
// Merchant slug availability
// ---------------------------------------------------------------------------

type SlugStatus = { checking: boolean; available: boolean | null; message: string };

/** Validates locally first, then asks the backend (debounced) whether the slug is free. */
function useMerchantSlugCheck(rawSlug: string, currentSlug?: string): SlugStatus {
  const slug = rawSlug.trim();

  const local = useMemo<SlugStatus | null>(() => {
    if (!slug) return { checking: false, available: null, message: '' };
    if (currentSlug && slug === currentSlug)
      return { checking: false, available: true, message: '' };
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return {
        checking: false,
        available: false,
        message: 'Only lowercase letters, numbers, and hyphens allowed.',
      };
    }
    if (RESERVED_SLUGS.includes(slug)) {
      return {
        checking: false,
        available: false,
        message: 'This slug is a reserved system keyword.',
      };
    }
    return null;
  }, [slug, currentSlug]);

  const [remote, setRemote] = useState<(SlugStatus & { slug: string }) | null>(null);

  useEffect(() => {
    if (local) return;
    let cancelled = false;
    const handler = setTimeout(async () => {
      try {
        const res = await marketplaceApi.checkMerchantSlug(slug);
        if (cancelled) return;
        setRemote({
          slug,
          checking: false,
          available: res.available,
          message: res.available ? '' : res.message || 'Already in use.',
        });
      } catch (err) {
        console.error('Merchant slug check failed:', err);
        if (!cancelled) setRemote({ slug, checking: false, available: null, message: '' });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(handler);
    };
  }, [slug, local]);

  if (local) return local;
  if (remote && remote.slug === slug) {
    return { checking: false, available: remote.available, message: remote.message };
  }
  return { checking: true, available: null, message: '' };
}

function SlugField({
  value,
  onChange,
  status,
  required,
}: {
  value: string;
  onChange: (slug: string) => void;
  status: SlugStatus;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor="merchant-slug" className={`${labelClass} flex items-center justify-between`}>
        <span>Merchant URL Namespace{required ? ' *' : ''}</span>
        {status.checking ? (
          <span className="text-[10px] text-blue-500 animate-pulse">Checking availability…</span>
        ) : status.available === true ? (
          <span className="text-[10px] text-emerald-600 flex items-center gap-1 font-bold">
            ✓ Available
          </span>
        ) : status.available === false ? (
          <span className="text-[10px] text-red-500 flex items-center gap-1 font-bold">
            ✕ {status.message}
          </span>
        ) : null}
      </label>
      <input
        id="merchant-slug"
        className={`${inputClass} ${
          status.available === true
            ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20'
            : status.available === false
              ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
              : ''
        }`}
        placeholder="e.g. al-fardan"
        value={value}
        onChange={(e) => onChange(cleanSlug(e.target.value))}
      />
      {value && (
        <p className="mt-1.5 text-[11px] text-slate-500 font-mono">
          Screens URL prefix:{' '}
          <span className="text-slate-800 font-semibold">screen.aurify.ae/{value}</span>
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared presentational pieces
// ---------------------------------------------------------------------------

function NoticeBanner({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  if (!notice) return null;
  return (
    <div
      role={notice.type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
        notice.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-800'
      }`}
    >
      {notice.type === 'success' ? (
        <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
      ) : (
        <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
      )}
      <span className="flex-1">{notice.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss message"
        className="flex-shrink-0"
      >
        <X className="h-3.5 w-3.5 opacity-50 hover:opacity-100" />
      </button>
    </div>
  );
}

function StatusBanner({ merchant }: { merchant: Merchant }) {
  if (merchant.status === 'Pending') {
    return (
      <div className="flex items-start gap-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-5">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-100">
          <Clock className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <p className="font-semibold text-blue-800">Pending Admin Approval</p>
          <p className="mt-0.5 text-sm text-blue-700">
            Your merchant registration is under review. You&apos;ll receive access once approved.
            This usually takes 1–2 business days.
          </p>
        </div>
      </div>
    );
  }
  if (merchant.status === 'Active') {
    return (
      <div className="flex items-start gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 p-5">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
        </div>
        <div>
          <p className="font-semibold text-emerald-800">Account Active</p>
          <p className="mt-0.5 text-sm text-emerald-700">
            Your merchant account is fully approved. You can now publish screens and go live.
          </p>
        </div>
      </div>
    );
  }
  if (merchant.status === 'Suspended') {
    return (
      <div className="flex items-start gap-4 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 p-5">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-100">
          <XCircle className="h-5 w-5 text-red-600" />
        </div>
        <div>
          <p className="font-semibold text-red-800">Account Suspended</p>
          <p className="mt-0.5 text-sm text-red-700">
            Your account has been suspended. Please contact support.
          </p>
        </div>
      </div>
    );
  }
  return null;
}

function ApprovalTimeline({ status }: { status: string }) {
  const steps = [
    { label: 'Registration', done: true },
    { label: 'Pending Review', done: status === 'Active' || status === 'Suspended' },
    { label: 'Admin Approved', done: status === 'Active' },
    { label: 'Dashboard Access', done: status === 'Active' },
  ];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="mb-4 text-sm font-semibold text-slate-700">Registration Progress</p>
      <div className="flex items-center gap-0">
        {steps.map((step, i) => (
          <React.Fragment key={step.label}>
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all ${
                  step.done
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                {step.done ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <span
                className={`text-center text-[10px] font-medium leading-tight ${
                  step.done ? 'text-emerald-600' : 'text-slate-400'
                }`}
                style={{ maxWidth: 72 }}
              >
                {step.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`h-0.5 flex-1 -translate-y-3 transition-all ${
                  steps[i + 1].done ? 'bg-emerald-500' : 'bg-slate-200'
                }`}
              />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

const COLOR_FIELDS: { key: ColorKey; label: string; hint: string }[] = [
  {
    key: 'primaryColor',
    label: 'Primary Color',
    hint: 'Main brand color, used for headings & accents',
  },
  { key: 'secondaryColor', label: 'Secondary Color', hint: 'Background or supporting color' },
  { key: 'accentColor', label: 'Accent Color', hint: 'Highlight color for prices & badges' },
];

function BrandingEditor({
  branding,
  companyName,
  onChange,
}: {
  branding: Branding;
  companyName: string;
  onChange: (patch: Partial<Branding>) => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Color Pickers */}
      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-slate-700">Color Palette</h4>
        {COLOR_FIELDS.map((field) => (
          <div key={field.key} className="flex items-center gap-4">
            <div className="relative">
              <input
                type="color"
                aria-label={field.label}
                value={branding[field.key]}
                onChange={(e) => onChange({ [field.key]: e.target.value })}
                className="h-12 w-12 cursor-pointer rounded-xl border-2 border-slate-200 p-0.5"
              />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-700">{field.label}</p>
              <p className="text-xs text-slate-400">{field.hint}</p>
              <p className="mt-0.5 font-mono text-xs text-slate-500">{branding[field.key]}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Live Preview */}
      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-slate-700">Live Preview</h4>
        <div
          className="relative overflow-hidden rounded-2xl p-5 shadow-inner"
          style={{ background: branding.secondaryColor, fontFamily: branding.fontFamily }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-lg font-bold" style={{ color: branding.primaryColor }}>
                {companyName || 'Your Company'}
              </p>
              <p className="text-xs opacity-60 text-white">Jewellery & Bullion</p>
            </div>
            <div
              className="rounded-lg px-3 py-1 text-xs font-bold"
              style={{ background: branding.primaryColor, color: branding.secondaryColor }}
            >
              LIVE
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {['GOLD', 'SILVER'].map((metal, i) => (
              <div
                key={metal}
                className="rounded-lg p-3"
                style={{
                  background: `${branding.primaryColor}22`,
                  borderLeft: `3px solid ${i === 0 ? branding.primaryColor : branding.accentColor}`,
                }}
              >
                <p
                  className="text-[10px] font-bold"
                  style={{ color: i === 0 ? branding.primaryColor : branding.accentColor }}
                >
                  {metal}
                </p>
                <p className="text-sm font-bold text-white">{i === 0 ? '2,345.60' : '28.40'}</p>
                <p className="text-[9px] text-white/50">USD/oz</p>
              </div>
            ))}
          </div>
          <div
            className="mt-3 rounded px-3 py-1.5 text-[10px] font-semibold"
            style={{ background: branding.accentColor, color: branding.secondaryColor }}
          >
            📢 Special offer: Gold coins available today
          </div>
        </div>

        {/* Font Family */}
        <div>
          <label className={labelClass}>Font Family</label>
          <Select
            value={branding.fontFamily}
            onChange={(e) => onChange({ fontFamily: e.target.value as string })}
            displayEmpty
            fullWidth
            size="small"
            inputProps={{ 'aria-label': 'Font Family' }}
            sx={{ ...selectSx, fontFamily: branding.fontFamily }}
          >
            <MenuItem value="" disabled>
              Select font
            </MenuItem>
            {FONT_FAMILIES.map((f) => (
              <MenuItem key={f} value={f} style={{ fontFamily: f }}>
                {f}
              </MenuItem>
            ))}
          </Select>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Registration wizard (user has no merchant yet)
// ---------------------------------------------------------------------------

type RegistrationForm = {
  companyName: string;
  slug: string;
  companyLogo: string;
  businessType: string;
  country: string;
  city: string;
  address: string;
  website: string;
  email: string;
  phone: string;
  whatsapp: string;
  services: Record<string, boolean>;
  branding: Branding;
};

function RegistrationWizard({ onRegistered }: { onRegistered: (m: Merchant) => void }) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [form, setForm] = useState<RegistrationForm>({
    companyName: '',
    slug: '',
    companyLogo: '',
    businessType: 'Jewellery Shop',
    country: 'United Arab Emirates',
    city: 'Dubai',
    address: '',
    website: '',
    email: '',
    phone: '',
    whatsapp: '',
    services: defaultServices,
    branding: defaultBranding,
  });
  const slugStatus = useMerchantSlugCheck(form.slug);

  const register = async () => {
    if (!form.companyName.trim()) {
      setStep(1);
      setNotice({ type: 'error', text: 'Company name is required.' });
      return;
    }
    if (slugStatus.available === false) {
      setStep(1);
      setNotice({ type: 'error', text: slugStatus.message || 'Choose a different URL.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const saved = await marketplaceApi.registerMerchant(form);
      onRegistered(saved);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Registration failed',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <NoticeBanner notice={notice} onClose={() => setNotice(null)} />
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden relative">
        {/* Step Tabs */}
        <div className="flex border-b border-slate-100 bg-slate-50/50">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex flex-1 items-center justify-center gap-2 px-4 py-4 text-sm font-semibold transition-all cursor-pointer ${
                step === s.id
                  ? 'border-b-2 border-blue-600 bg-white text-blue-700'
                  : step > s.id
                    ? 'text-emerald-600'
                    : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  step === s.id
                    ? 'bg-blue-600 text-white'
                    : step > s.id
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 text-slate-500'
                }`}
              >
                {step > s.id ? <Check className="h-3 w-3" /> : s.id}
              </span>
              <span className="hidden sm:block">{s.label}</span>
            </button>
          ))}
        </div>

        <div className="p-6 lg:p-8">
          {/* STEP 1 — Company Info */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Company Information</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Business info displayed across showroom screens.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-company" className={labelClass}>
                    Company Name *
                  </label>
                  <input
                    id="reg-company"
                    className={inputClass}
                    placeholder="e.g. Al Fardan Jewellery"
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <SlugField
                    required
                    value={form.slug}
                    status={slugStatus}
                    onChange={(slug) => setForm({ ...form, slug })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Business Type</label>
                  <Select
                    value={form.businessType}
                    onChange={(e) => setForm({ ...form, businessType: e.target.value as string })}
                    displayEmpty
                    fullWidth
                    size="small"
                    inputProps={{ 'aria-label': 'Business Type' }}
                    sx={selectSx}
                  >
                    <MenuItem value="" disabled>
                      Select type
                    </MenuItem>
                    {BUSINESS_TYPES.map((t) => (
                      <MenuItem key={t} value={t}>
                        {t}
                      </MenuItem>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="reg-country" className={labelClass}>
                    Country
                  </label>
                  <input
                    id="reg-country"
                    className={inputClass}
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="reg-city" className={labelClass}>
                    City
                  </label>
                  <input
                    id="reg-city"
                    className={inputClass}
                    placeholder="Dubai"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-address" className={labelClass}>
                    Address
                  </label>
                  <input
                    id="reg-address"
                    className={inputClass}
                    placeholder="Street, Building, Area"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="reg-email" className={labelClass}>
                    <Mail className="inline h-3 w-3 mr-1" />
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    className={inputClass}
                    placeholder="info@company.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="reg-website" className={labelClass}>
                    <Globe className="inline h-3 w-3 mr-1" />
                    Website
                  </label>
                  <input
                    id="reg-website"
                    className={inputClass}
                    placeholder="https://company.com"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className={labelClass}>
                    <Phone className="inline h-3 w-3 mr-1" />
                    Phone
                  </label>
                  <input
                    id="reg-phone"
                    className={inputClass}
                    placeholder="+971 ..."
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="reg-whatsapp" className={labelClass}>
                    <MessageCircle className="inline h-3 w-3 mr-1" />
                    WhatsApp
                  </label>
                  <input
                    id="reg-whatsapp"
                    className={inputClass}
                    placeholder="+971 ..."
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="btn-primary cursor-pointer"
                >
                  Next: Choose Services
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 — Services */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Select Services</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Choose the services your business requires.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {SERVICE_CARDS.map((svc) => {
                  const selected = form.services[svc.key];
                  return (
                    <button
                      key={svc.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          services: { ...prev.services, [svc.key]: !prev.services[svc.key] },
                        }))
                      }
                      className={`relative flex flex-col items-start gap-3 rounded-2xl border-2 p-5 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-blue-400 bg-blue-50/50 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600">
                          <Check className="h-3.5 w-3.5 text-white" />
                        </span>
                      )}
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl transition-all shadow-sm ${
                          selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <svc.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{svc.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{svc.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-secondary cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="btn-primary cursor-pointer"
                >
                  Next: Branding
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 — Branding */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Brand Identity</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Define showroom TV screen branding colors.
                </p>
              </div>
              <BrandingEditor
                branding={form.branding}
                companyName={form.companyName}
                onChange={(patch) =>
                  setForm((prev) => ({ ...prev, branding: { ...prev.branding, ...patch } }))
                }
              />
              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="btn-secondary cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={register}
                  disabled={saving || slugStatus.checking}
                  className="btn-primary px-8 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Rocket className="h-4 w-4" />
                      Submit Registration
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Profile editor (existing merchant)
// ---------------------------------------------------------------------------

const SECTIONS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'company', label: 'Company', icon: Building2 },
  { key: 'branding', label: 'Branding', icon: Palette },
  { key: 'social', label: 'Social Media', icon: Globe },
  { key: 'hours', label: 'Business Hours', icon: Clock },
  { key: 'branches', label: 'Branches', icon: MapPin },
] as const;

type SectionKey = (typeof SECTIONS)[number]['key'];

const cardClass =
  'rounded-3xl border border-white/80 bg-white/70 backdrop-blur-2xl p-8 shadow-[0_8px_40px_rgb(0,0,0,0.04)]';

function SectionHeading({
  icon: Icon,
  tone,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <h2 className="flex items-center gap-3 font-black text-slate-900 text-xl tracking-tight">
      <div className={`p-2.5 rounded-xl shadow-[inset_0_2px_4px_rgba(255,255,255,0.5)] ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      {children}
    </h2>
  );
}

function ProfileEditor({
  initialMerchant,
  initialProfile,
}: {
  initialMerchant: MerchantRecord;
  initialProfile: ProfileState;
}) {
  const [merchant, setMerchant] = useState<MerchantRecord>(initialMerchant);
  const [profile, setProfile] = useState<ProfileState>(initialProfile);
  const [branding, setBranding] = useState<Branding>({
    ...defaultBranding,
    ...(initialMerchant.branding || {}),
  });
  const [brandingDirty, setBrandingDirty] = useState(false);
  const [savedSlug, setSavedSlug] = useState(initialMerchant.slug || '');
  const [section, setSection] = useState<SectionKey>('overview');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const slugStatus = useMerchantSlugCheck(merchant.slug || '', savedSlug);

  const save = async () => {
    if (!merchant.companyName?.trim()) {
      setSection('company');
      setNotice({ type: 'error', text: 'Company name is required.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    setSaved(false);
    try {
      const payload: Record<string, unknown> = {
        companyName: merchant.companyName,
        slug: merchant.slug,
        logo: merchant.logo,
        phone: merchant.phone,
        whatsapp: merchant.whatsapp,
        website: profile.website,
        address: profile.address,
        banner: profile.banner,
        about: profile.about,
        branches: profile.branches || [],
        socialLinks: profile.socialLinks || {},
        businessHours: profile.businessHours || {},
      };
      // Only send branding when it was edited, so saving other fields never rewrites it.
      if (brandingDirty) payload.branding = branding;

      const data = await marketplaceApi.updateProfile(payload);
      if (data.merchant) {
        setMerchant((prev) => ({ ...prev, ...data.merchant }));
        setSavedSlug(data.merchant.slug || '');
      }
      if (data.profile) setProfile(data.profile as ProfileState);
      setBrandingDirty(false);
      setSaved(true);
      setNotice({ type: 'success', text: 'Profile saved successfully.' });
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const setSocial = (key: string, value: string) =>
    setProfile((prev) => ({ ...prev, socialLinks: { ...(prev.socialLinks || {}), [key]: value } }));

  const setHours = (key: string, value: string) =>
    setProfile((prev) => ({
      ...prev,
      businessHours: { ...(prev.businessHours || {}), [key]: value },
    }));

  const addBranch = () =>
    setProfile((prev) => ({
      ...prev,
      branches: [...(prev.branches || []), { name: '', city: '', address: '', phone: '' }],
    }));

  const updateBranch = (index: number, field: keyof BranchItem, value: string) =>
    setProfile((prev) => {
      const branches = [...(prev.branches || [])];
      branches[index] = { ...branches[index], [field]: value };
      return { ...prev, branches };
    });

  const removeBranch = (index: number) =>
    setProfile((prev) => ({
      ...prev,
      branches: (prev.branches || []).filter((_, i) => i !== index),
    }));

  const selectedServices = SERVICE_CARDS.filter((svc) => merchant.services?.[svc.key]);
  const location = [merchant.city, merchant.country].filter(Boolean).join(', ');

  return (
    <div className="space-y-6">
      <StatusBanner merchant={merchant} />
      <ApprovalTimeline status={merchant.status} />
      <NoticeBanner notice={notice} onClose={() => setNotice(null)} />

      {/* Profile Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 h-40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/profile-bg.svg"
          alt=""
          className="absolute top-0 right-20 h-full w-fit object-contain opacity-40"
        />
        {profile.banner && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.banner}
            alt="Banner"
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-4 left-6 flex items-end gap-4">
          <div className="relative h-16 w-16 rounded-2xl border-2 border-white/20 bg-slate-700 flex items-center justify-center shadow-xl overflow-hidden">
            {merchant.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={merchant.logo} alt="Logo" className="h-full w-full object-cover" />
            ) : (
              <span className="text-2xl font-bold text-white">
                {merchant.companyName?.charAt(0) || '?'}
              </span>
            )}
          </div>
          <div className="pb-1">
            <p className="text-lg font-bold text-white">{merchant.companyName || 'Your Company'}</p>
            <p className="text-xs text-white/60">{merchant.email}</p>
          </div>
        </div>
      </div>

      {/* Section Navigation */}
      <div
        role="tablist"
        className="relative flex overflow-x-auto rounded-2xl border border-white/60 bg-white/40 backdrop-blur-xl p-1.5 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
      >
        {SECTIONS.map((tab) => {
          const isActive = section === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSection(tab.key)}
              className={`relative z-10 flex flex-1 items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm transition-all duration-300 whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'text-blue-700 font-bold'
                  : 'text-slate-500 font-semibold hover:text-slate-700 hover:bg-slate-50/50'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="merchantProfileActiveTab"
                  className="absolute inset-0 bg-white rounded-xl shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] -z-10 border border-slate-100"
                  transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                />
              )}
              <tab.icon className={`h-4 w-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION: Overview */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Monitor className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-500">Live Screens</p>
                <p className="text-xl font-bold text-slate-900">
                  {merchant.maxScreens || 1} Allowed
                </p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <Calendar className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-500">Service Ends</p>
                <p className="text-xl font-bold text-slate-900">
                  {merchant.serviceEndDate
                    ? new Date(merchant.serviceEndDate).toLocaleDateString()
                    : 'N/A'}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4 justify-between group cursor-pointer hover:border-blue-300 transition-colors text-left"
              onClick={() => setSection('company')}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  <Edit2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-500">Manage Profile</p>
                  <p className="text-lg font-bold text-slate-900">Edit Settings</p>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-slate-300 group-hover:text-blue-500 transition-colors" />
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:flex-row">
            {/* Identity Column */}
            <div className="md:w-1/3 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-8 flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center mb-4 overflow-hidden relative">
                {merchant.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={merchant.logo}
                    alt="Logo"
                    className="w-full h-full object-contain p-2"
                  />
                ) : (
                  <Building2 className="h-8 w-8 text-slate-300" />
                )}
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {merchant.companyName || 'My Business'}
              </h3>
              {merchant.businessType && (
                <p className="text-sm font-semibold text-blue-600 mt-1">{merchant.businessType}</p>
              )}
              {location && (
                <div className="flex flex-wrap justify-center gap-2 mt-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/50 text-slate-600 text-xs font-semibold">
                    <MapPin className="h-3 w-3" />
                    {location}
                  </span>
                </div>
              )}
            </div>

            {/* Contact Details Column */}
            <div className="md:w-2/3 p-8 flex flex-col justify-center">
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-6">
                Contact Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {[
                  {
                    label: 'Email Address',
                    value: merchant.email,
                    icon: Mail,
                    tone: 'bg-blue-50 text-blue-500',
                  },
                  {
                    label: 'Phone',
                    value: merchant.phone,
                    icon: Phone,
                    tone: 'bg-emerald-50 text-emerald-500',
                  },
                  {
                    label: 'WhatsApp',
                    value: merchant.whatsapp,
                    icon: Smartphone,
                    tone: 'bg-green-50 text-green-500',
                  },
                  {
                    label: 'Website',
                    value: profile.website,
                    icon: Globe,
                    tone: 'bg-indigo-50 text-indigo-500',
                  },
                ].map((row) => (
                  <div key={row.label} className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${row.tone}`}
                    >
                      <row.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">{row.label}</p>
                      <p className="text-sm font-bold text-slate-800">
                        {row.value || 'Not provided'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mt-8 mb-3">
                Services
              </h4>
              {selectedServices.length === 0 ? (
                <p className="text-sm text-slate-500">No services selected</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedServices.map((svc) => (
                    <span
                      key={svc.key}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"
                    >
                      <svc.icon className="h-3 w-3" />
                      {svc.title}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: Company */}
      {section === 'company' && (
        <div className={cardClass}>
          <div className="mb-8">
            <SectionHeading
              icon={Building2}
              tone="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 text-blue-600"
            >
              Company Details
            </SectionHeading>
          </div>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-company" className={labelClass}>
                Company Name *
              </label>
              <input
                id="profile-company"
                className={inputClass}
                value={merchant.companyName || ''}
                onChange={(e) => setMerchant((m) => ({ ...m, companyName: e.target.value }))}
              />
            </div>
            <SlugField
              value={merchant.slug || ''}
              status={slugStatus}
              onChange={(slug) => setMerchant((m) => ({ ...m, slug }))}
            />
            <div className="sm:col-span-2">
              <label htmlFor="profile-about" className={labelClass}>
                About Us
              </label>
              <textarea
                id="profile-about"
                className={`${inputClass} resize-none`}
                rows={3}
                placeholder="Tell customers about your business..."
                value={profile.about || ''}
                onChange={(e) => setProfile({ ...profile, about: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="profile-website" className={labelClass}>
                <Globe className="inline h-3 w-3 mr-1" />
                Website
              </label>
              <input
                id="profile-website"
                className={inputClass}
                placeholder="https://..."
                value={profile.website || ''}
                onChange={(e) => setProfile({ ...profile, website: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="profile-address" className={labelClass}>
                <MapPin className="inline h-3 w-3 mr-1" />
                Address
              </label>
              <input
                id="profile-address"
                className={inputClass}
                placeholder="Street, Building, Area"
                value={profile.address || ''}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className={labelClass}>
                <Phone className="inline h-3 w-3 mr-1" />
                Phone
              </label>
              <input
                id="profile-phone"
                className={inputClass}
                placeholder="+971 ..."
                value={merchant.phone || ''}
                onChange={(e) => setMerchant((m) => ({ ...m, phone: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="profile-whatsapp" className={labelClass}>
                <MessageCircle className="inline h-3 w-3 mr-1" />
                WhatsApp
              </label>
              <input
                id="profile-whatsapp"
                className={inputClass}
                placeholder="+971 ..."
                value={merchant.whatsapp || ''}
                onChange={(e) => setMerchant((m) => ({ ...m, whatsapp: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="profile-email" className={labelClass}>
                <Mail className="inline h-3 w-3 mr-1" />
                Email
              </label>
              <input
                id="profile-email"
                className={`${inputClass} cursor-not-allowed bg-slate-50 text-slate-500`}
                value={merchant.email || ''}
                readOnly
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Your account email can&apos;t be changed here. Contact support to update it.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: Branding */}
      {section === 'branding' && (
        <div className={cardClass}>
          <div className="mb-8">
            <SectionHeading
              icon={Palette}
              tone="bg-gradient-to-br from-amber-500/10 to-yellow-500/10 text-amber-600"
            >
              Brand Identity
            </SectionHeading>
            <p className="mt-2 text-sm text-slate-500">
              Showroom TV branding colors, used when a screen&apos;s theme doesn&apos;t set its own.
            </p>
          </div>
          <BrandingEditor
            branding={branding}
            companyName={merchant.companyName}
            onChange={(patch) => {
              setBranding((prev) => ({ ...prev, ...patch }));
              setBrandingDirty(true);
            }}
          />
        </div>
      )}

      {/* SECTION: Social Media */}
      {section === 'social' && (
        <div className={cardClass}>
          <div className="mb-8">
            <SectionHeading
              icon={Globe}
              tone="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 text-indigo-600"
            >
              Social Media Links
            </SectionHeading>
          </div>
          <div className="space-y-4">
            {SOCIAL_CONFIGS.map((soc) => (
              <div key={soc.key} className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-slate-50 ${soc.color}`}
                >
                  <soc.icon className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <label
                    htmlFor={`social-${soc.key}`}
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    {soc.label}
                  </label>
                  <input
                    id={`social-${soc.key}`}
                    className={inputClass}
                    placeholder={soc.placeholder}
                    value={profile.socialLinks?.[soc.key] || ''}
                    onChange={(e) => setSocial(soc.key, e.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: Business Hours */}
      {section === 'hours' && (
        <div className={cardClass}>
          <div className="mb-8">
            <SectionHeading
              icon={Clock}
              tone="bg-gradient-to-br from-emerald-500/10 to-teal-500/10 text-emerald-600"
            >
              Business Hours
            </SectionHeading>
          </div>
          <div className="space-y-4">
            {HOURS_CONFIG.map((h) => (
              <div
                key={h.key}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/60 bg-slate-50/50 backdrop-blur-sm px-5 py-4 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] transition-all hover:bg-white"
              >
                <label
                  htmlFor={`hours-${h.key}`}
                  className="text-sm font-bold text-slate-700 w-32 tracking-wide"
                >
                  {h.label}
                </label>
                <input
                  id={`hours-${h.key}`}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-blue-500/50 focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all duration-300"
                  placeholder="e.g. 09:00 – 18:00 or Closed"
                  value={profile.businessHours?.[h.key] || ''}
                  onChange={(e) => setHours(h.key, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: Branches */}
      {section === 'branches' && (
        <div className={cardClass}>
          <div className="mb-8 flex items-center justify-between">
            <SectionHeading
              icon={MapPin}
              tone="bg-gradient-to-br from-amber-500/10 to-orange-500/10 text-amber-600"
            >
              Branch Locations
            </SectionHeading>
            <button type="button" onClick={addBranch} className="btn-secondary">
              <Plus className="h-4 w-4" />
              Add Branch
            </button>
          </div>
          {!profile.branches || profile.branches.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <MapPin className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No branches added yet</p>
              <p className="text-xs mt-1">
                Click &quot;Add Branch&quot; to add your first location
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {profile.branches.map((branch, i) => (
                <div
                  key={i}
                  className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                      Branch {i + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBranch(i)}
                      aria-label={`Remove branch ${i + 1}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 text-red-400 hover:bg-red-50 transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        { field: 'name', label: 'Branch Name *', placeholder: 'e.g. Main Branch' },
                        { field: 'city', label: 'City', placeholder: 'Dubai' },
                        { field: 'address', label: 'Address', placeholder: 'Street, Building' },
                        { field: 'phone', label: 'Phone', placeholder: '+971 ...' },
                      ] as const
                    ).map(({ field, label, placeholder }) => (
                      <div key={field}>
                        <label htmlFor={`branch-${i}-${field}`} className={labelClass}>
                          {label}
                        </label>
                        <input
                          id={`branch-${i}-${field}`}
                          className={inputClass}
                          placeholder={placeholder}
                          value={branch[field] || ''}
                          onChange={(e) => updateBranch(i, field, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Save Button */}
      {section !== 'overview' && (
        <div className="flex justify-end sticky bottom-6 z-20">
          <button
            type="button"
            onClick={save}
            disabled={saving || slugStatus.available === false || slugStatus.checking}
            className="group relative flex items-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-10 py-4 font-bold text-white shadow-[0_8px_25px_rgba(79,70,229,0.3)] transition-all duration-300 hover:shadow-[0_12px_35px_rgba(79,70,229,0.4)] hover:-translate-y-1 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : saved ? (
              <Check className="h-5 w-5" />
            ) : (
              <Save className="h-5 w-5 group-hover:scale-110 transition-transform" />
            )}
            <span className="tracking-wide text-sm">
              {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Profile'}
            </span>
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-indigo-600 to-purple-600 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Entry component
// ---------------------------------------------------------------------------

type Loaded =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'unregistered' }
  | { state: 'ready'; merchant: MerchantRecord; profile: ProfileState; version: number };

type LoadResult =
  | Exclude<Loaded, { state: 'loading' } | { state: 'ready' }>
  | {
      state: 'ready';
      merchant: MerchantRecord;
      profile: ProfileState;
    };

async function fetchMerchantProfile(): Promise<LoadResult> {
  try {
    const m = await marketplaceApi.myMerchant();
    if (!m) return { state: 'unregistered' };
    const data = await marketplaceApi.getProfile();
    const merchant: MerchantRecord = { ...m, ...(data.merchant || {}) };
    const profile = (data.profile || {}) as ProfileState;
    return {
      state: 'ready',
      merchant,
      profile: {
        ...profile,
        // Older profiles may only have these on the merchant record.
        website: profile.website ?? merchant.website,
        address: profile.address ?? merchant.address,
      },
    };
  } catch (err) {
    return {
      state: 'error',
      message: err instanceof Error ? err.message : 'Failed to load profile',
    };
  }
}

export default function MerchantProfileTab({ standalone = false }: { standalone?: boolean }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });

  const load = useCallback(
    () =>
      fetchMerchantProfile().then((result) =>
        setLoaded((prev) =>
          result.state === 'ready'
            ? { ...result, version: prev.state === 'ready' ? prev.version + 1 : 0 }
            : result
        )
      ),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const status = loaded.state === 'ready' ? loaded.merchant.status : null;
  const Heading = standalone ? 'h1' : 'h2';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <Heading className={`${standalone ? 'text-2xl' : 'text-xl'} font-bold text-slate-900`}>
            Company Profile
          </Heading>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage your brand identity, contact info, TV branding, social links, and branch
            locations.
          </p>
        </div>
        {status && (
          <span
            className={`inline-flex items-center gap-1.5 self-start rounded-full px-4 py-1.5 text-xs font-bold tracking-wide lg:self-auto ${
              status === 'Active'
                ? 'bg-emerald-100 text-emerald-700'
                : status === 'Suspended'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-blue-100 text-blue-700'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                status === 'Active'
                  ? 'bg-emerald-500'
                  : status === 'Suspended'
                    ? 'bg-red-500'
                    : 'bg-blue-500 animate-pulse'
              }`}
            />
            {status}
          </span>
        )}
      </div>

      {loaded.state === 'loading' && (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin mb-3" />
          <p className="text-sm">Loading profile settings...</p>
        </div>
      )}

      {loaded.state === 'error' && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span className="flex-1">{loaded.message}</span>
          <button
            type="button"
            onClick={() => {
              setLoaded({ state: 'loading' });
              load();
            }}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loaded.state === 'unregistered' && <RegistrationWizard onRegistered={() => load()} />}

      {loaded.state === 'ready' && (
        <ProfileEditor
          key={loaded.version}
          initialMerchant={loaded.merchant}
          initialProfile={loaded.profile}
        />
      )}
    </div>
  );
}
