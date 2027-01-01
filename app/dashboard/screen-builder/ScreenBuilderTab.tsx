'use client';

import React, { useEffect, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import Theme1Layout from '@/components/live-screen/theme1/Theme1Layout';
import Theme2Layout from '@/components/live-screen/theme2/Theme2Layout';
import Theme3Layout from '@/components/live-screen/theme3/Theme3Layout';
import {
  marketplaceApi,
  type Merchant,
  type MerchantTheme,
  type ScreenLayout,
} from '@/lib/api/marketplace';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Loader2,
  Monitor,
  Palette,
  Rocket,
  Save,
  Settings2,
  Trash2,
  Tv,
  X,
  XCircle,
  AlertTriangle,
  Plus,
  Undo,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '@/components/loader/loader';
import { getDefaultColumns, WIDGET_LABEL_MAP } from '@/lib/layoutUtils';
import {
  applyThemeSwitch,
  buildPreviewData,
  clearLocalDraft,
  colorCategoriesForTheme,
  defaultDraft,
  GLOBAL_COLORS_TITLE,
  getStepStatuses,
  hasThemeCustomizations,
  layoutToDraft,
  normalizeDraft,
  parseAssignedDevices,
  readLocalDraft,
  serializeDraft,
  shouldOfferLocalDraft,
  THEME_DEFAULTS,
  writeLocalDraft,
  type DraftState,
} from './builder/draft';
import { confirmDiscardChanges, confirmRestoreDraft, confirmThemeSwitch } from './builder/dialogs';
import { useBeforeUnloadWarning } from './builder/useBeforeUnloadWarning';

const WIDGETS = ['Spot Rates', 'Commodity Table', 'News', 'Clock', 'Date', 'Footer'];

const WIDGET_LABELS: Record<string, string> = {
  'Commodity Table': 'Commodity Table',
  'Spot Rates': 'Spot Rates',
  Date: 'System Clock',
  Clock: 'World Clocks',
  Footer: 'Powered By (Footer)',
  News: 'News',
};

const LAYOUTS = [
  {
    id: 'theme1',
    label: 'Theme 1',
    colors: [
      { key: 'primary', label: 'Primary', default: '#d4a017' },
      { key: 'secondary', label: 'Secondary', default: '#111827' },
      { key: 'accent', label: 'Accent', default: '#38bdf8' },
      { key: 'backgroundColor', label: 'Background', default: '#140b10' },
      { key: 'tableHeaderBg', label: 'Table Header Bg', default: '#280f05' },
      { key: 'tableText', label: 'Table Text', default: '#ffffff' },
      { key: 'buyBg', label: 'Buy Box Bg', default: '#280f05' },
      { key: 'buyText', label: 'Buy Text', default: '#20c997' },
      { key: 'sellBg', label: 'Sell Box Bg', default: '#280f05' },
      { key: 'sellText', label: 'Sell Text', default: '#ff4d4d' },
      { key: 'clockText', label: 'Clock Text', default: '#000000' },
      { key: 'dateText', label: 'Date Text', default: '#000000' },
      { key: 'newsBg', label: 'News Bg', default: '#111827' },
      { key: 'newsText', label: 'News Text', default: '#ffffff' },
      { key: 'poweredByText', label: 'Powered By Text', default: '#000000' },
    ],
  },
  {
    id: 'theme2',
    label: 'Theme 2',
    colors: [
      { key: 'primary', label: 'Primary', default: '#d4a017' },
      { key: 'secondary', label: 'Secondary', default: '#111827' },
      { key: 'accent', label: 'Accent', default: '#38bdf8' },
      { key: 'poweredByText', label: 'Powered By Text', default: '#ffffff' },
    ],
  },
  {
    id: 'theme3',
    label: 'Theme 3',
    colors: [
      { key: 'primary', label: 'Primary', default: '#d4a017' },
      { key: 'secondary', label: 'Secondary', default: '#111827' },
      { key: 'accent', label: 'Accent', default: '#38bdf8' },
      { key: 'poweredByText', label: 'Powered By Text', default: '#FFC983' },
    ],
  },
];

const SECTIONS = [
  { id: 'header', label: 'Header' },
  { id: 'spotRates', label: 'Spot Rates' },
  { id: 'commodities', label: 'Commodity Table' },
  { id: 'news', label: 'News Ticker' },
];

import { Newspaper } from 'lucide-react';
import NewsManagementTab from './NewsManagementTab';

const STEPS = [
  { id: 1, label: 'Setup & Theme', icon: Settings2 },
  { id: 2, label: 'Customize', icon: Palette },
  { id: 3, label: 'News & Content', icon: Newspaper },
  { id: 4, label: 'Go Live', icon: Monitor },
];

interface ScreenBuilderTabProps {
  editingLayoutId?: string;
  setEditingLayoutId: (id: string | undefined) => void;
  setActiveTab: (tab: string) => void;
  onSaveSuccess?: () => void;
}

const TVPreviewRenderer = ({
  data,
  isDraggable = true,
  onOrderChange,
}: {
  data: any;
  isDraggable?: boolean;
  onOrderChange?: (left: string[], right: string[]) => void;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (let entry of entries) {
        // Parent container width divided by 1920 to find the scale
        setScale(entry.contentRect.width / 1920);
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const enhancedData = buildPreviewData(data);

  return (
    <div
      ref={containerRef}
      className="w-full relative overflow-hidden"
      style={{ aspectRatio: '16/9' }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          width: '1920px',
          height: '1080px',
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      >
        {enhancedData?.layout?.selectedLayout === 'theme3' ? (
          <Theme3Layout
            data={enhancedData}
            isPreview={true}
            isDraggable={isDraggable}
            onOrderChange={onOrderChange}
          />
        ) : enhancedData?.layout?.selectedLayout === 'theme2' ? (
          <Theme2Layout
            data={enhancedData}
            isPreview={true}
            isDraggable={isDraggable}
            onOrderChange={onOrderChange}
          />
        ) : (
          <Theme1Layout
            data={enhancedData}
            isPreview={true}
            isDraggable={isDraggable}
            onOrderChange={onOrderChange}
          />
        )}
      </div>
    </div>
  );
};

export default function ScreenBuilderTab({
  editingLayoutId,
  setEditingLayoutId,
  setActiveTab,
  onSaveSuccess,
}: ScreenBuilderTabProps) {
  const [openAccordion, setOpenAccordion] = useState<string | null>(GLOBAL_COLORS_TITLE);
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryLayoutId = searchParams.get('layoutId') || undefined;
  const activeEditingLayoutId = editingLayoutId || queryLayoutId;
  const initialStep = parseInt(searchParams.get('step') || '1', 10);
  const [step, setStepState] = useState(isNaN(initialStep) ? 1 : initialStep);

  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [themes, setThemes] = useState<MerchantTheme[]>([]);
  const [layouts, setLayouts] = useState<ScreenLayout[]>([]);
  const [news, setNews] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'info' | 'success' | 'error'>('info');
  const [draft, setDraft] = useState<DraftState>(defaultDraft);
  // Serialized copy of the last saved/loaded draft; the draft is dirty when it differs.
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() => new Set([step]));
  const [columnHistory, setColumnHistory] = useState<{ left: string[]; right: string[] }[]>([]);
  const [draggedSection, setDraggedSection] = useState<string | null>(null);
  const [draggedItem, setDraggedItem] = useState<{
    id: string;
    sourceCol: 'left' | 'right';
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const isFirstLoad = useRef(true);

  const [slugChecking, setSlugChecking] = useState(false);
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [slugMessage, setSlugMessage] = useState<string>('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [setAsProfileLogo, setSetAsProfileLogo] = useState(false);
  const [commodities, setCommodities] = useState<any[]>([]);

  const showMessage = (text: string, type: 'info' | 'success' | 'error' = 'info') => {
    toast.dismiss();
    if (type === 'error') toast.error(text);
    else if (type === 'success') toast.success(text);
    else toast(text);
  };

  const syncLogoToProfile = async (logoUrl: string) => {
    try {
      const res = await marketplaceApi.updateProfile({ logo: logoUrl });
      if (res?.merchant) {
        setMerchant(
          (prev) =>
            ({
              ...(prev || {}),
              ...res.merchant,
              commodities: (res.merchant as any)?.commodities?.length
                ? (res.merchant as any).commodities
                : (prev as any)?.commodities || commodities || [],
            }) as Merchant
        );
        if ((res.merchant as any)?.commodities?.length) {
          setCommodities((res.merchant as any).commodities);
        }
      }
      showMessage('Logo set as company profile icon!', 'success');
    } catch (err: any) {
      console.error('Failed to sync profile logo:', err);
      showMessage(err?.message || 'Failed to set profile icon', 'error');
    }
  };

  const validateStep1 = (showAlert = true): boolean => {
    if (!draft.name.trim()) {
      if (showAlert) showMessage('Please enter a screen name before proceeding.', 'error');
      return false;
    }
    if (!draft.screenSlug?.trim()) {
      if (showAlert) showMessage('Please enter a URL slug before proceeding.', 'error');
      return false;
    }
    if (slugChecking) {
      if (showAlert)
        showMessage('Validating screen URL availability, please wait a moment...', 'info');
      return false;
    }
    if (slugAvailable === false) {
      if (showAlert)
        showMessage(
          slugMessage
            ? `Cannot proceed: ${slugMessage}`
            : '✕ This URL is already in use. Please choose a different URL slug.',
          'error'
        );
      return false;
    }
    if (!draft.selectedLayout) {
      if (showAlert) showMessage('Please select a layout before proceeding.', 'error');
      return false;
    }
    return true;
  };

  const setStep = (newStep: number, validate = true) => {
    if (validate && newStep > 1) {
      if (!validateStep1(true)) {
        return;
      }
    }
    setStepState(newStep);
    setVisitedSteps((prev) => (prev.has(newStep) ? prev : new Set(prev).add(newStep)));
    const params = new URLSearchParams(searchParams.toString());
    params.set('step', newStep.toString());
    router.push(`?${params.toString()}`);
  };

  const isDirty = useMemo(
    () => !loading && savedSnapshot !== null && serializeDraft(draft) !== savedSnapshot,
    [draft, savedSnapshot, loading]
  );

  useBeforeUnloadWarning(isDirty);

  // Keep a local copy only while there are unsaved changes, stamped with when it was written.
  useEffect(() => {
    if (isFirstLoad.current || loading) return;
    if (isDirty) writeLocalDraft(draft);
    else clearLocalDraft();
  }, [draft, isDirty, loading]);

  /** Resolves true when it is fine to leave the current draft (clean, or user discards). */
  const confirmLeave = async (): Promise<boolean> => {
    if (!isDirty) return true;
    const discard = await confirmDiscardChanges();
    if (discard) clearLocalDraft();
    return discard;
  };

  useEffect(() => {
    // Avoid checking slug prematurely during initial load before the draft is loaded
    if (loading || isFirstLoad.current) return;

    const slug = draft.screenSlug?.trim();
    if (!slug) {
      setSlugAvailable(null);
      setSlugMessage('');
      setSuggestions([]);
      return;
    }

    if (!/^[a-z0-9-]+$/.test(slug)) {
      setSlugAvailable(false);
      setSlugMessage('Only lowercase letters, numbers, and hyphens allowed.');
      setSuggestions([]);
      return;
    }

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
    if (RESERVED_SLUGS.includes(slug)) {
      setSlugAvailable(false);
      setSlugMessage('This slug is a reserved system keyword.');
      setSuggestions([]);
      return;
    }

    setSlugChecking(true);
    const handler = setTimeout(async () => {
      try {
        const res = await marketplaceApi.checkScreenSlug(slug, draft.layoutId);
        setSlugAvailable(res.available);
        setSlugMessage(res.message || '');
        setSuggestions(
          res.suggestions ||
            (!res.available
              ? [
                  `${slug}-2`,
                  `${slug}-${new Date().getFullYear()}`,
                  `${slug}-live`,
                  `${slug}-display`,
                ]
              : [])
        );
      } catch (err: any) {
        setSlugAvailable(null);
        setSlugMessage('Unable to verify URL availability.');
        setSuggestions([]);
      } finally {
        setSlugChecking(false);
      }
    }, 400);

    return () => clearTimeout(handler);
  }, [draft.screenSlug, draft.layoutId, loading]);

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'backgroundUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 5MB file size limit check
    const MAX_SIZE_MB = 5;
    const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

    if (file.size > MAX_SIZE_BYTES) {
      showMessage(
        `⚠️ File size exceeds ${MAX_SIZE_MB}MB (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please choose an image smaller than 5MB.`,
        'error'
      );
      e.target.value = ''; // Reset input field
      return;
    }

    // Auto-compress and scale to standard high-resolution display dimensions
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const MAX_WIDTH = field === 'logoUrl' ? 600 : 1920;
        const MAX_HEIGHT = field === 'logoUrl' ? 600 : 1080;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH || height > MAX_HEIGHT) {
          if (width / height > MAX_WIDTH / MAX_HEIGHT) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          } else {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        let finalUrl = event.target?.result as string;
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          finalUrl = canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
        }
        setDraft((prev) => ({ ...prev, [field]: finalUrl }));
        if (field === 'logoUrl' && setAsProfileLogo) {
          syncLogoToProfile(finalUrl);
        }
      };
      img.onerror = () => {
        const rawUrl = event.target?.result as string;
        setDraft((prev) => ({ ...prev, [field]: rawUrl }));
        if (field === 'logoUrl' && setAsProfileLogo) {
          syncLogoToProfile(rawUrl);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const load = async (options: { ignoreLocalDraft?: boolean; layoutId?: string } = {}) => {
    // After a save the props/query still hold the old id in this closure, so the caller
    // passes the saved layout's id explicitly.
    const targetLayoutId = options.layoutId || activeEditingLayoutId;
    setLoading(true);
    try {
      const [m, installed, savedLayouts, newsItems] = await Promise.all([
        marketplaceApi.myMerchant(),
        marketplaceApi.installedThemes(),
        marketplaceApi.layouts(),
        marketplaceApi.news().catch(() => []),
      ]);
      setMerchant(m);
      setCommodities((m as any)?.commodities || []);
      setThemes(installed);
      setLayouts(savedLayouts);
      setNews(newsItems);
      setColumnHistory([]);

      const currentThemeId = installed[0]?.themeId || '';
      const localDraft = options.ignoreLocalDraft ? null : readLocalDraft();

      if (targetLayoutId) {
        const target = savedLayouts.find((l) => l.layoutId === targetLayoutId);
        if (target) {
          const serverDraft = layoutToDraft(target, currentThemeId);
          let nextDraft = serverDraft;
          // Only offer the local copy when it is newer than the saved layout, and ask.
          if (localDraft?.savedAt && shouldOfferLocalDraft(localDraft, target, serverDraft)) {
            if (await confirmRestoreDraft(localDraft.savedAt)) {
              nextDraft = normalizeDraft({ ...localDraft.draft, layoutId: target.layoutId });
            } else {
              clearLocalDraft();
            }
          }
          setDraft(nextDraft);
          setSavedSnapshot(serializeDraft(serverDraft));
        }
      } else {
        const freshDraft: DraftState = { ...defaultDraft, themeId: currentThemeId };
        if (localDraft && !localDraft.draft.layoutId) {
          // Unsaved new screen: nothing on the server to conflict with, so restore it.
          setDraft(normalizeDraft(localDraft.draft));
        } else {
          setDraft(freshDraft);
          setStep(1);
        }
        setSavedSnapshot(serializeDraft(freshDraft));
      }
      isFirstLoad.current = false;
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Failed to load builder', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [editingLayoutId, queryLayoutId]);

  const loadedLayout = layouts.find((l) => l.layoutId === draft.layoutId);
  const stepStatuses = getStepStatuses({
    current: step,
    step1Valid: validateStep1(false),
    visited: visitedSteps,
    isSavedLayout: Boolean(loadedLayout),
    isLive: Boolean(
      loadedLayout?.status === 'published' && !loadedLayout.hasUnpublishedChanges && !isDirty
    ),
  });

  const selectTheme = async (themeId: string, themeLabel: string) => {
    const isSameTheme = themeId === draft.selectedLayout;
    const customized = hasThemeCustomizations(draft, columnHistory.length);
    if (isSameTheme && !customized) return;
    if (customized && !(await confirmThemeSwitch(themeLabel, isSameTheme))) return;
    setColumnHistory([]);
    setDraft((prev) => applyThemeSwitch(prev, themeId));
  };

  const selectedTheme = themes.find((t) => t.themeId === draft.themeId);
  const themeColors = selectedTheme?.customizations as
    { colors?: { primary?: string; secondary?: string; accent?: string } } | undefined;

  const canGoLive = Boolean(
    merchant?.status === 'Active' && draft.selectedLayout && draft.name.trim()
  );

  const moveSection = (targetSection: string) => {
    if (!draggedSection || draggedSection === targetSection) return;
    setDraft((prev) => {
      const next = prev.sectionOrder.filter((s) => s !== draggedSection);
      const idx = next.indexOf(targetSection);
      next.splice(idx, 0, draggedSection);
      return { ...prev, sectionOrder: next };
    });
    setDraggedSection(null);
  };

  const shiftSection = (sectionId: string, direction: -1 | 1) => {
    setDraft((prev) => {
      const order = [...prev.sectionOrder];
      const index = order.indexOf(sectionId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return prev;
      [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
      return { ...prev, sectionOrder: order };
    });
  };

  const handleDragStart = (id: string, sourceCol: 'left' | 'right') => {
    setDraggedItem({ id, sourceCol });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (targetCol: 'left' | 'right', targetIndex?: number) => {
    if (!draggedItem) return;
    const { id, sourceCol } = draggedItem;

    setDraft((prev) => {
      let left = prev.leftColumnOrder.filter((x) => x !== id);
      let right = prev.rightColumnOrder.filter((x) => x !== id);

      const targetList = targetCol === 'left' ? left : right;
      if (targetIndex !== undefined) {
        targetList.splice(targetIndex, 0, id);
      } else {
        targetList.push(id);
      }

      return {
        ...prev,
        leftColumnOrder: targetCol === 'left' ? targetList : left,
        rightColumnOrder: targetCol === 'right' ? targetList : right,
      };
    });
    setDraggedItem(null);
  };

  const moveItem = (
    id: string,
    sourceCol: 'left' | 'right',
    direction: 'up' | 'down' | 'left' | 'right'
  ) => {
    setDraft((prev) => {
      let left = [...prev.leftColumnOrder];
      let right = [...prev.rightColumnOrder];

      if (direction === 'left' && sourceCol === 'right') {
        right = right.filter((x) => x !== id);
        left.push(id);
      } else if (direction === 'right' && sourceCol === 'left') {
        left = left.filter((x) => x !== id);
        right.push(id);
      } else {
        const list = sourceCol === 'left' ? left : right;
        const index = list.indexOf(id);
        if (index >= 0) {
          if (direction === 'up' && index > 0) {
            const temp = list[index];
            list[index] = list[index - 1];
            list[index - 1] = temp;
          } else if (direction === 'down' && index < list.length - 1) {
            const temp = list[index];
            list[index] = list[index + 1];
            list[index + 1] = temp;
          }
        }
      }

      return {
        ...prev,
        leftColumnOrder: left,
        rightColumnOrder: right,
      };
    });
  };

  const isWidgetActive = (widgetId: string) => {
    if (widgetId === 'logo') return draft.showLogo || draft.showName;
    if (widgetId === 'commodityTable') return true;
    if (widgetId === 'spotRates') return true;
    if (widgetId === 'worldClock') return draft.widgets.includes('Clock');
    if (widgetId === 'systemClock') return draft.widgets.includes('Date');
    if (widgetId === 'footer') return true;
    return true;
  };

  const buildPayload = (themeId: string) => ({
    layoutId: draft.layoutId,
    name: draft.name,
    screenSlug: draft.screenSlug,
    themeId,
    header: {
      company: merchant?.companyName,
      layout: draft.selectedLayout,
      newsHeading: draft.newsHeading,
    },
    body: {
      sectionOrder: draft.sectionOrder,
      assignedDevices: parseAssignedDevices(draft.assignedDevices),
    },
    sidebar: {},
    footer: { ticker: 'enabled' },
    widgets: Array.from(new Set([...draft.widgets, 'Spot Rates', 'Commodity Table', 'Footer'])),
    styles: {
      ...((selectedTheme?.customizations as Record<string, unknown>) || {}),
      colorOverride: draft.colorOverride,
      showLogo: draft.showLogo,
      showName: draft.showName,
      logoUrl: draft.logoUrl,
      backgroundUrl: draft.backgroundUrl,
      selectedClocks: draft.selectedClocks,
      leftColumnOrder: draft.leftColumnOrder,
      rightColumnOrder: draft.rightColumnOrder,
    },
  });

  const defaults = getDefaultColumns(draft.selectedLayout);
  const isLayoutCustomized =
    (draft.leftColumnOrder &&
      JSON.stringify(draft.leftColumnOrder) !== JSON.stringify(defaults.left)) ||
    (draft.rightColumnOrder &&
      JSON.stringify(draft.rightColumnOrder) !== JSON.stringify(defaults.right));

  const handleUndo = () => {
    if (columnHistory.length === 0) return;
    const previousState = columnHistory[columnHistory.length - 1];
    setColumnHistory((prev) => prev.slice(0, -1));
    setDraft((prev) => ({
      ...prev,
      leftColumnOrder: previousState.left,
      rightColumnOrder: previousState.right,
    }));
  };

  const handleResetLayout = () => {
    const currentDefaults = getDefaultColumns(draft.selectedLayout);
    setColumnHistory((prev) => [
      ...prev,
      {
        left: draft.leftColumnOrder || currentDefaults.left,
        right: draft.rightColumnOrder || currentDefaults.right,
      },
    ]);
    setDraft((prev) => ({
      ...prev,
      leftColumnOrder: currentDefaults.left,
      rightColumnOrder: currentDefaults.right,
    }));
  };

  const save = async () => {
    if (!draft.name.trim()) {
      showMessage('Please enter a screen name in Step 1 before saving.', 'error');
      setStep(1);
      return;
    }
    if (slugChecking) {
      showMessage('Validating screen URL availability, please wait a moment...', 'info');
      return;
    }
    if (slugAvailable === false) {
      showMessage(
        `The URL slug "${draft.screenSlug}" is unavailable. Please choose another.`,
        'error'
      );
      setStep(1);
      return;
    }
    const themeId = draft.themeId || themes[0]?.themeId || 'default';
    setSaving(true);
    try {
      const saved = await marketplaceApi.saveLayout(buildPayload(themeId));
      const savedDraft: DraftState = { ...draft, layoutId: saved.layoutId, themeId };
      clearLocalDraft();
      setDraft(savedDraft);
      setSavedSnapshot(serializeDraft(savedDraft));
      if (setEditingLayoutId) {
        setEditingLayoutId(saved.layoutId);
      }
      const params = new URLSearchParams(searchParams.toString());
      params.set('layoutId', saved.layoutId);
      router.push(`?${params.toString()}`);
      await load({ ignoreLocalDraft: true, layoutId: saved.layoutId });
      showMessage(
        saved.status === 'published'
          ? 'Changes saved. The TV keeps showing the current version until you click Go Live.'
          : 'Draft saved successfully.',
        'success'
      );
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Save failed. Please try again.';
      showMessage(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!draft.name.trim()) {
      showMessage('Please provide a screen name in Step 1 before going live.', 'error');
      setStep(1);
      return;
    }

    if (merchant?.status !== 'Active') {
      showMessage('Your merchant account must be approved and active before going live.', 'error');
      return;
    }

    if (!draft.selectedLayout) {
      showMessage('Please select a layout in Step 1.', 'error');
      setStep(1);
      return;
    }

    if (slugChecking) {
      showMessage('Validating screen URL, please wait a moment...', 'info');
      return;
    }

    if (slugAvailable === false) {
      showMessage(
        `The URL slug "${draft.screenSlug}" is already in use. Please enter an available URL.`,
        'error'
      );
      setStep(1);
      return;
    }

    setSaving(true);
    try {
      const saved = await marketplaceApi.saveLayout(buildPayload(draft.themeId));
      let layoutId = saved.layoutId;

      const result = await marketplaceApi.publishLayout(layoutId, {
        assignedDevices: parseAssignedDevices(draft.assignedDevices),
      });

      clearLocalDraft();
      setColumnHistory([]);
      setDraft(defaultDraft);
      setSavedSnapshot(serializeDraft(defaultDraft));
      setVisitedSteps(new Set([1]));
      setStepState(1);
      if (setEditingLayoutId) {
        setEditingLayoutId(undefined);
      }

      showMessage(`🎉 Screen is live: ${result.liveUrl}`, 'success');

      // Navigate to My Screens tab
      if (setActiveTab) {
        setActiveTab('my-screens');
      } else if (onSaveSuccess) {
        onSaveSuccess();
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Publish failed. Please check your screen configuration.';
      showMessage(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = async () => {
    if (!(await confirmLeave())) return;
    if (setEditingLayoutId) {
      setEditingLayoutId(undefined);
    }
    const params = new URLSearchParams(searchParams.toString());
    params.delete('layoutId');
    params.delete('step');
    router.push(`?${params.toString()}`);
    setColumnHistory([]);
    setDraft(defaultDraft);
    setSavedSnapshot(serializeDraft(defaultDraft));
    setVisitedSteps(new Set([1]));
    setStep(1);
    clearLocalDraft();
    showMessage('Form reset. Ready to create a new screen config.', 'info');
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all';

  if (loading)
    return (
      <div className="py-20">
        <Loader />
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {draft.layoutId ? `Edit Screen: ${draft.name}` : 'Create New Screen'}
          </h2>
          <p className="text-sm text-slate-500">
            Customize and publish your live showroom TV rate boards.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              if (await confirmLeave()) setActiveTab('my-screens');
            }}
            className="btn-secondary hidden sm:flex"
          >
            <Monitor className="h-4 w-4" />
            My Screens
          </button>
          {draft.layoutId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-blue-600 hover:bg-blue-50/50 hover:border-blue-300 transition-all flex items-center gap-1.5 shadow-sm"
              title="Reset Builder and Create New Screen"
            >
              <Plus className="h-3.5 w-3.5" />
              New Screen
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving || slugAvailable === false || slugChecking}
            className="btn-secondary"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Draft
          </button>
          <button
            type="button"
            onClick={publish}
            disabled={!canGoLive || saving || slugAvailable === false || slugChecking}
            className="btn-primary"
          >
            <Rocket className="h-4 w-4" />
            Go Live
          </button>
        </div>
      </div>

      <div className="flex items-center gap-0 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-1">
        {STEPS.map((s) => {
          const status = stepStatuses[s.id];
          return (
            <React.Fragment key={s.id}>
              <button
                type="button"
                onClick={() => setStep(s.id)}
                aria-current={status === 'current' ? 'step' : undefined}
                aria-label={`Step ${s.id}: ${s.label}${
                  status === 'complete' ? ' (complete)' : status === 'current' ? ' (current)' : ''
                }`}
                title={status === 'complete' ? 'Complete' : undefined}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                  status === 'current'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : status === 'complete'
                      ? 'text-emerald-600 hover:text-emerald-700'
                      : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    status === 'current'
                      ? 'bg-blue-600 text-white'
                      : status === 'complete'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {status === 'complete' ? <Check className="h-3 w-3" /> : s.id}
                </span>
                <span className="hidden sm:block">{s.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sticky top-6 h-fit max-h-[80dvh] overflow-y-auto">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 text-sm">Screen Details</h3>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Screen Name
                </label>
                <input
                  className={inputClass}
                  placeholder="e.g. Main Showroom"
                  value={draft.name}
                  onChange={(e) => {
                    const newName = e.target.value;
                    setDraft((prev) => {
                      const oldGeneratedSlug = prev.name
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/(^-|-$)+/g, '');
                      const isDefaultOrGenerated =
                        prev.screenSlug === 'main' ||
                        prev.screenSlug === oldGeneratedSlug ||
                        !prev.screenSlug;

                      if (!prev.layoutId && isDefaultOrGenerated) {
                        const newSlug =
                          newName
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/(^-|-$)+/g, '') || 'main';
                        return { ...prev, name: newName, screenSlug: newSlug };
                      }
                      return { ...prev, name: newName };
                    });
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 flex items-center justify-between">
                  <span>URL Slug</span>
                  {slugChecking ? (
                    <span className="text-[10px] text-blue-500 animate-pulse">
                      Checking availability…
                    </span>
                  ) : slugAvailable === true ? (
                    <span className="text-[10px] text-emerald-600 flex items-center gap-1 font-bold">
                      ✓ Available
                    </span>
                  ) : slugAvailable === false ? (
                    <span className="text-[10px] text-red-500 flex items-center gap-1 font-bold">
                      ✕ {slugMessage}
                    </span>
                  ) : null}
                </label>
                <input
                  className={`${inputClass} ${
                    slugAvailable === true
                      ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20'
                      : slugAvailable === false
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
                        : ''
                  }`}
                  placeholder="main"
                  value={draft.screenSlug}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    const cleanVal = rawVal
                      .toLowerCase()
                      .replace(/\s+/g, '-')
                      .replace(/[^a-z0-9-]/g, '');
                    setDraft({ ...draft, screenSlug: cleanVal });
                  }}
                />

                <div className="mt-2 space-y-1.5">
                  <p className="text-[11px] text-slate-500 font-mono break-all">
                    URL:{' '}
                    <span className="text-slate-800 font-semibold">
                      screen.aurify.ae/
                      {draft.screenSlug
                        ? `${merchant?.slug || 'merchant'}/${draft.screenSlug}`
                        : '[Screen URL]'}
                    </span>
                  </p>
                  <p className="text-[10px] text-blue-600 bg-blue-50/50 border border-blue-100/30 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5 leading-relaxed">
                    <span className="font-bold flex-shrink-0">Tip:</span>
                    <span>
                      You can customize your URL prefix by changing the brand namespace inside the
                      Company Profile page.
                    </span>
                  </p>
                </div>

                {slugAvailable === false && suggestions.length > 0 && (
                  <div className="mt-2.5">
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                      Suggestions:
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {suggestions.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => setDraft({ ...draft, screenSlug: sug })}
                          className="px-2 py-0.5 rounded text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors font-medium border border-slate-200"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Theme Selection */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="font-bold text-slate-800 text-sm mb-3">Select Layout Theme</h3>
                <div className="space-y-3">
                  {LAYOUTS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => selectTheme(l.id, l.label)}
                      className={`w-full flex items-center justify-between rounded-xl border-2 p-4 text-left transition-all ${
                        draft.selectedLayout === l.id
                          ? 'border-blue-500 bg-blue-50/50'
                          : 'border-slate-100 hover:border-slate-200'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-slate-800 block text-sm">{l.label}</span>
                        <span className="text-xs text-slate-500">
                          {l.id === 'theme1'
                            ? 'Classic layout with gradients'
                            : l.id === 'theme2'
                              ? 'Modern layout with glassmorphism'
                              : 'Premium dark themed layout'}
                        </span>
                      </div>
                      {draft.selectedLayout === l.id && (
                        <div className="h-5 w-5 rounded-full bg-blue-600 flex items-center justify-center">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" onClick={() => setStep(2)} className="btn-primary w-full mt-4">
                Next: Customize Screen <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 text-sm">Customize Details</h3>

              <div className="space-y-4">
                <h4 className="font-semibold text-slate-700 text-xs uppercase tracking-wide">
                  Branding & Assets
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <span>Upload Logo</span>
                      <span className="text-[10px] lowercase text-slate-400 font-normal">
                        Max 5MB
                      </span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'logoUrl')}
                      className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                    />
                    {draft.logoUrl && (
                      <div className="mt-2.5 space-y-2">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold">Current:</span>
                          <img
                            src={draft.logoUrl}
                            alt="logo"
                            className="h-8 w-auto rounded border border-slate-200 bg-slate-50 object-contain p-0.5"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setDraft({ ...draft, logoUrl: '' });
                              setSetAsProfileLogo(false);
                            }}
                            className="p-1 text-red-500 hover:bg-red-50 rounded-lg transition-all"
                            title="Remove Logo"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                          <input
                            type="checkbox"
                            id="setAsProfileLogoCheckbox"
                            checked={setAsProfileLogo}
                            onChange={async (e) => {
                              const checked = e.target.checked;
                              setSetAsProfileLogo(checked);
                              if (checked && draft.logoUrl) {
                                syncLogoToProfile(draft.logoUrl);
                              }
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                          <label
                            htmlFor="setAsProfileLogoCheckbox"
                            className="text-xs text-slate-600 select-none cursor-pointer font-medium"
                          >
                            Set as profile icon
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <span>Background Image</span>
                      <span className="text-[10px] lowercase text-slate-400 font-normal">
                        Max 5MB (1080p/4K)
                      </span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'backgroundUrl')}
                      className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                    />
                    {draft.backgroundUrl && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold">Current:</span>
                        <img
                          src={draft.backgroundUrl}
                          alt="background"
                          className="h-8 w-12 rounded border border-slate-200 bg-slate-50 object-cover p-0.5"
                        />
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, backgroundUrl: '' })}
                          className="p-1 text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          title="Remove Background"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { key: 'showLogo', label: 'Show logo' },
                        { key: 'showName', label: 'Show company name' },
                      ] as const
                    ).map((toggle) => (
                      <label
                        key={toggle.key}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={draft[toggle.key]}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, [toggle.key]: e.target.checked }))
                          }
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                        />
                        {toggle.label}
                      </label>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    The company name from your profile is shown in place of the logo when the logo
                    is hidden. Hide both to remove the logo area from the screen.
                  </p>
                </div>

                <div className="pt-2">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Visible Elements & Colors
                  </label>
                  <div className="flex flex-col gap-3">
                    {colorCategoriesForTheme(draft.selectedLayout).map((category) => {
                      const widget = category.requiredWidget || '';
                      const hasWidget = !!widget;
                      const isRequired =
                        hasWidget && ['Spot Rates', 'Commodity Table', 'Footer'].includes(widget);
                      const isChecked = isRequired
                        ? true
                        : hasWidget
                          ? draft.widgets.includes(widget)
                          : true;

                      return (
                        <div
                          key={category.title}
                          className={`border rounded-xl bg-white overflow-hidden ${
                            isChecked ? 'border-slate-200' : 'border-slate-100 '
                          }`}
                        >
                          <div className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors">
                            {hasWidget ? (
                              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 flex-1 cursor-default">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={isRequired}
                                  onChange={(e) => {
                                    if (isRequired) return;
                                    if (e.target.checked) {
                                      setDraft({ ...draft, widgets: [...draft.widgets, widget] });
                                      setOpenAccordion(category.title);
                                    } else {
                                      setDraft({
                                        ...draft,
                                        widgets: draft.widgets.filter((w) => w !== widget),
                                      });
                                    }
                                  }}
                                  className={`rounded border-slate-300 text-blue-600 focus:ring-blue-600 h-4 w-4 cursor-pointer flex-shrink-0 ${
                                    isRequired ? 'cursor-not-allowed opacity-50' : ''
                                  }`}
                                />
                                <span
                                  onClick={() =>
                                    setOpenAccordion(
                                      openAccordion === category.title ? null : category.title
                                    )
                                  }
                                  className="flex items-center gap-2 select-none cursor-pointer hover:text-blue-600 transition-colors flex-1 py-1"
                                >
                                  {WIDGET_LABELS[widget] || widget}
                                  {isRequired && (
                                    <span className="text-[10px] font-semibold bg-slate-200/60 text-slate-500 border border-slate-300/40 rounded px-1.5 py-0.5 leading-none select-none">
                                      Required
                                    </span>
                                  )}
                                </span>
                              </div>
                            ) : (
                              <div
                                onClick={() =>
                                  setOpenAccordion(
                                    openAccordion === category.title ? null : category.title
                                  )
                                }
                                className="text-sm font-semibold text-slate-700 flex-1 cursor-pointer hover:text-blue-600 transition-colors py-1"
                              >
                                {category.title}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setOpenAccordion(
                                  openAccordion === category.title ? null : category.title
                                )
                              }
                              className="p-1 hover:bg-slate-200 rounded-md transition-colors"
                            >
                              {openAccordion === category.title ? (
                                <ChevronDown className="h-4 w-4 text-slate-500" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-500" />
                              )}
                            </button>
                          </div>

                          <div
                            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                              openAccordion === category.title
                                ? 'grid-rows-[1fr] opacity-100'
                                : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="p-4 border-t border-slate-100 bg-white">
                                {widget === 'Clock' && (
                                  <div className="mb-5">
                                    <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-3">
                                      World Clocks
                                    </h4>
                                    <div className="grid grid-cols-2 gap-3">
                                      {[
                                        { id: 'india', label: 'India' },
                                        { id: 'uae', label: 'UAE' },
                                        { id: 'london', label: 'London' },
                                        { id: 'usa', label: 'USA (New York)' },
                                        { id: 'singapore', label: 'Singapore' },
                                        { id: 'saudi', label: 'Saudi Arabia' },
                                        { id: 'qatar', label: 'Qatar' },
                                        { id: 'bahrain', label: 'Bahrain' },
                                        { id: 'kuwait', label: 'Kuwait' },
                                        { id: 'oman', label: 'Oman' },
                                      ].map((clock) => {
                                        const activeClocks = draft.selectedClocks || [
                                          'india',
                                          'uae',
                                          'london',
                                        ];
                                        return (
                                          <label
                                            key={clock.id}
                                            className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={activeClocks.includes(clock.id)}
                                              onChange={(e) => {
                                                const current = draft.selectedClocks || [
                                                  'india',
                                                  'uae',
                                                  'london',
                                                ];
                                                if (e.target.checked) {
                                                  setDraft({
                                                    ...draft,
                                                    selectedClocks: [...current, clock.id],
                                                  });
                                                } else {
                                                  setDraft({
                                                    ...draft,
                                                    selectedClocks: current.filter(
                                                      (c) => c !== clock.id
                                                    ),
                                                  });
                                                }
                                              }}
                                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600 h-3 w-3 cursor-pointer"
                                            />
                                            {clock.label}
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-3">
                                  {category.title}
                                </h4>
                                <div className="flex gap-3 flex-wrap">
                                  {category.colors.map((color) => {
                                    const activeDefault =
                                      THEME_DEFAULTS[draft.selectedLayout]?.[color.key] ||
                                      THEME_DEFAULTS.theme1[color.key];
                                    return (
                                      <div
                                        key={color.key}
                                        className="bg-slate-50 rounded-xl p-2 border border-slate-100 flex flex-col gap-1 w-[120px]"
                                      >
                                        <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500 truncate">
                                          {color.label}
                                        </label>
                                        <div className="flex items-center gap-2">
                                          {color.type === 'checkbox' ? (
                                            <input
                                              type="checkbox"
                                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                                              checked={draft.colorOverride[color.key] === 'true'}
                                              onChange={(e) =>
                                                setDraft({
                                                  ...draft,
                                                  colorOverride: {
                                                    ...draft.colorOverride,
                                                    [color.key]: e.target.checked
                                                      ? 'true'
                                                      : 'false',
                                                  },
                                                })
                                              }
                                            />
                                          ) : (
                                            <>
                                              <input
                                                type="color"
                                                className="h-8 w-8 cursor-pointer rounded bg-transparent border-0 p-0"
                                                value={
                                                  draft.colorOverride[color.key] ||
                                                  activeDefault ||
                                                  '#000000'
                                                }
                                                onChange={(e) =>
                                                  setDraft({
                                                    ...draft,
                                                    colorOverride: {
                                                      ...draft.colorOverride,
                                                      [color.key]: e.target.value,
                                                    },
                                                  })
                                                }
                                              />
                                              <span className="text-xs font-mono text-slate-600">
                                                {draft.colorOverride[color.key] || activeDefault}
                                              </span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary">
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button type="button" onClick={() => setStep(3)} className="btn-primary flex-1">
                    Next: News & Content <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 text-sm">News & Content</h3>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Page Content Title (News Heading)
                </label>
                <input
                  className={inputClass}
                  placeholder="e.g. Live Updates"
                  value={draft.newsHeading || ''}
                  onChange={(e) => setDraft({ ...draft, newsHeading: e.target.value })}
                />
              </div>

              <div className="border-t border-slate-100 pt-4">
                <NewsManagementTab
                  isEmbedded={true}
                  onUpdate={() =>
                    marketplaceApi
                      .news()
                      .then(setNews)
                      .catch(() => [])
                  }
                />
              </div>

              <div className="flex gap-2 mt-6">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary">
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button type="button" onClick={() => setStep(4)} className="btn-primary flex-1">
                  Next: Preview & Go Live <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 text-sm">Go Live</h3>

              <div>
                <label
                  htmlFor="assignedDevicesInput"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Assigned Devices
                </label>
                <input
                  id="assignedDevicesInput"
                  className={inputClass}
                  placeholder="e.g. Lobby TV, Counter TV"
                  value={draft.assignedDevices}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, assignedDevices: e.target.value }))
                  }
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  Optional. Separate device names with commas.
                </p>
              </div>

              {/* Publish Checklist */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                <p className="text-sm font-semibold text-slate-800 mb-2">Publish Checklist</p>
                {[
                  { label: 'Screen name set', done: Boolean(draft.name.trim()), required: true },
                  { label: 'Theme selected', done: Boolean(draft.selectedLayout), required: true },
                  {
                    label: 'Merchant approved',
                    done: merchant?.status === 'Active',
                    required: true,
                  },
                  {
                    label: 'Custom logo selected',
                    done: Boolean(draft.logoUrl) || Boolean(merchant?.logo),
                    required: false,
                    warning:
                      !draft.logoUrl && merchant?.logo
                        ? 'Logo is taken from profile and custom logo is not selected'
                        : 'Using default placeholder logo',
                    isProfileFallback: !draft.logoUrl && Boolean(merchant?.logo),
                  },
                  {
                    label: 'Custom background selected',
                    done: Boolean(draft.backgroundUrl),
                    required: false,
                    warning: 'Using default theme background',
                  },
                  {
                    label: 'Custom news added',
                    done: Boolean(news && news.length > 0),
                    required: false,
                    warning: 'Using default system news items',
                  },
                ].map((item) => (
                  <div key={item.label} className="flex items-start gap-2.5 text-sm leading-normal">
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                    ) : item.required ? (
                      <XCircle className="h-4 w-4 text-rose-500 flex-shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <span
                        className={
                          item.done
                            ? 'text-slate-750'
                            : item.required
                              ? 'text-slate-400 font-medium'
                              : 'text-slate-500 font-medium'
                        }
                      >
                        {item.label}
                      </span>
                      {item.done && item.isProfileFallback && item.warning && (
                        <p className="text-[10px] text-blue-600 font-semibold mt-0.5">
                          ℹ️ {item.warning}
                        </p>
                      )}
                      {!item.done && !item.required && item.warning && (
                        <p className="text-[10px] text-amber-600 font-semibold mt-0.5">
                          ⚠️ {item.warning}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(3)} className="btn-secondary">
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={publish}
                  disabled={saving || !canGoLive || slugAvailable === false || slugChecking}
                  className="btn-primary flex-1"
                >
                  <Rocket className="h-4 w-4" /> Go Live
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Right: TV Preview */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm  h-fit">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Monitor className="h-5 w-5 text-blue-600" />
              Live TV Preview
            </div>

            <div className="flex items-center gap-2">
              {columnHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all border border-slate-200"
                >
                  <Undo className="h-3 w-3" /> Undo
                </button>
              )}
              {isLayoutCustomized && (
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-all border border-red-200"
                >
                  <RotateCcw className="h-3 w-3" /> Reset Layout
                </button>
              )}
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide ml-2">
                Full HD · 1080p
              </div>
            </div>
          </div>

          {/* TV Screen */}
          {/* @ts-ignore */}
          <TVPreviewRenderer
            data={{
              merchant,
              theme: selectedTheme,
              layout: draft,
              commodities:
                commodities.length > 0 ? commodities : (merchant as any)?.commodities || [],
              news: news,
            }}
            isDraggable={step === 2}
            onOrderChange={(newLeft, newRight) => {
              setColumnHistory((prev) => [
                ...prev,
                {
                  left: draft.leftColumnOrder || defaults.left,
                  right: draft.rightColumnOrder || defaults.right,
                },
              ]);
              setDraft((prev) => ({
                ...prev,
                leftColumnOrder: newLeft,
                rightColumnOrder: newRight,
              }));
            }}
          />

          {/* Saved Drafts */}
          {layouts.length > 0 && (
            <div className="mt-5">
              <h4 className="mb-3 text-sm font-bold text-slate-800">Saved Screen Configs</h4>
              <div className="grid grid-cols-2 gap-2 max-h-[160px] overflow-y-auto">
                {layouts.map((layout) => (
                  <button
                    key={layout.layoutId}
                    type="button"
                    onClick={async () => {
                      if (layout.layoutId === draft.layoutId) return;
                      if (!(await confirmLeave())) return;
                      if (setEditingLayoutId) {
                        setEditingLayoutId(layout.layoutId);
                      }
                      const params = new URLSearchParams(searchParams.toString());
                      params.set('layoutId', layout.layoutId);
                      router.push(`?${params.toString()}`);
                    }}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left hover:border-blue-200 hover:bg-blue-50/30 transition-all ${
                      activeEditingLayoutId === layout.layoutId
                        ? 'border-blue-500 bg-blue-50/30'
                        : 'border-slate-100 bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-800 truncate block">
                        {layout.name}
                      </span>
                      <span className="text-[10px] text-slate-400">/{layout.screenSlug}</span>
                    </div>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase flex-shrink-0 ${
                        layout.status === 'published'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {layout.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
