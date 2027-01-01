import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Merchant, ScreenLayout } from '@/lib/api/marketplace';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  params: new URLSearchParams(),
}));

type PreviewProps = {
  data: { merchant?: { companyName?: string }; layout: { styles: { showLogo?: boolean } } };
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => nav.params,
}));

vi.mock('@/lib/api/marketplace', () => ({
  marketplaceApi: {
    myMerchant: vi.fn(),
    installedThemes: vi.fn(),
    layouts: vi.fn(),
    news: vi.fn(),
    checkScreenSlug: vi.fn(),
    saveLayout: vi.fn(),
    publishLayout: vi.fn(),
    updateProfile: vi.fn(),
  },
}));

vi.mock('sweetalert2', () => ({ default: { fire: vi.fn() } }));

vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() });
  return { default: toast };
});

vi.mock('@/components/loader/loader', () => ({ default: () => <div>Loading…</div> }));
vi.mock('@/app/dashboard/screen-builder/NewsManagementTab', () => ({
  default: () => <div>News manager</div>,
}));

// The real theme layouts need live prices/sockets; a stub shows what the TV would receive.
vi.mock('@/components/live-screen/theme1/Theme1Layout', () => ({
  default: ({ data }: PreviewProps) => (
    <div
      data-testid="tv-preview"
      data-theme="theme1"
      data-showlogo={String(data.layout.styles.showLogo)}
    >
      {data.merchant?.companyName}
    </div>
  ),
}));
vi.mock('@/components/live-screen/theme2/Theme2Layout', () => ({
  default: ({ data }: PreviewProps) => (
    <div data-testid="tv-preview" data-theme="theme2">
      {data.merchant?.companyName}
    </div>
  ),
}));
vi.mock('@/components/live-screen/theme3/Theme3Layout', () => ({
  default: ({ data }: PreviewProps) => (
    <div data-testid="tv-preview" data-theme="theme3">
      {data.merchant?.companyName}
    </div>
  ),
}));

import ScreenBuilderTab from '@/app/dashboard/screen-builder/ScreenBuilderTab';
import { LOCAL_DRAFT_KEY, layoutToDraft } from '@/app/dashboard/screen-builder/builder/draft';
import { marketplaceApi } from '@/lib/api/marketplace';
import Swal from 'sweetalert2';

const api = vi.mocked(marketplaceApi);
const swalFire = vi.mocked(Swal.fire);

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const merchant = {
  merchantId: 'm1',
  companyName: 'Acme Gold',
  slug: 'acme',
  email: 'a@b.c',
  status: 'Active',
  services: {},
  branding: {},
  visibility: {},
} as Merchant;

const UPDATED_AT = '2026-06-01T10:00:00.000Z';

const savedLayout = {
  layoutId: 'layout-1',
  name: 'Server Name',
  screenSlug: 'server-screen',
  themeId: 'theme-a',
  widgets: ['Spot Rates', 'Commodity Table', 'News', 'Clock', 'Date', 'Footer'],
  styles: { showLogo: true, showName: true },
  header: { layout: 'theme1', newsHeading: 'Breaking News' },
  body: { sectionOrder: ['header'], assignedDevices: ['Lobby TV', 'Counter'] },
  status: 'published',
  hasUnpublishedChanges: false,
  updatedAt: UPDATED_AT,
} as unknown as ScreenLayout;

type Props = {
  editingLayoutId?: string;
  step?: number;
};

function renderBuilder({ editingLayoutId, step }: Props = {}) {
  nav.params = new URLSearchParams(step ? { step: String(step) } : {});
  const setActiveTab = vi.fn();
  const setEditingLayoutId = vi.fn();
  render(
    <ScreenBuilderTab
      editingLayoutId={editingLayoutId}
      setEditingLayoutId={setEditingLayoutId}
      setActiveTab={setActiveTab}
    />
  );
  return { setActiveTab, setEditingLayoutId };
}

async function waitForReady() {
  await screen.findByTestId('tv-preview');
}

/** Waits until the debounced slug availability check has finished. */
async function waitForSlugCheck() {
  await waitFor(() => expect(api.checkScreenSlug).toHaveBeenCalled(), { timeout: 2000 });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /Save Draft/ })).not.toBeDisabled()
  );
}

/** New screens always open on step 1; move to another step through the step bar. */
async function goToStep(user: ReturnType<typeof userEvent.setup>, id: number) {
  await waitForSlugCheck();
  await user.click(screen.getByRole('button', { name: new RegExp(`^Step ${id}:`) }));
}

function swalTitles() {
  return swalFire.mock.calls.map((c) => (c[0] as { title?: string })?.title);
}

function fireBeforeUnload() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  nav.push.mockReset();
  for (const fn of Object.values(api)) vi.mocked(fn).mockReset();
  api.myMerchant.mockResolvedValue(merchant);
  api.installedThemes.mockResolvedValue([]);
  api.layouts.mockResolvedValue([savedLayout]);
  api.news.mockResolvedValue([]);
  api.checkScreenSlug.mockResolvedValue({ available: true } as never);
  swalFire.mockReset();
  swalFire.mockResolvedValue({ isConfirmed: false, isDenied: false, isDismissed: true } as never);
});

describe('TV preview', () => {
  it('shows the merchant company name, not the news heading (matches the live TV)', async () => {
    renderBuilder({ editingLayoutId: 'layout-1' });
    const preview = await screen.findByTestId('tv-preview');
    expect(preview).toHaveTextContent('Acme Gold');
    expect(preview).not.toHaveTextContent('Breaking News');
  });
});

describe('theme switching', () => {
  it('switches straight away when nothing was customised', async () => {
    const user = userEvent.setup();
    renderBuilder();
    await waitForReady();
    await user.click(screen.getByRole('button', { name: /Theme 2/ }));
    expect(swalFire).not.toHaveBeenCalled();
    expect(screen.getByTestId('tv-preview')).toHaveAttribute('data-theme', 'theme2');
  });

  it('asks first when colours were customised, and does nothing on cancel', async () => {
    const user = userEvent.setup();
    const stored = { ...layoutToDraft(savedLayout, ''), layoutId: '' };
    stored.colorOverride = { ...stored.colorOverride, buyBg: '#ff0000' };
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), draft: stored }));
    renderBuilder();
    await waitForReady();

    await user.click(screen.getByRole('button', { name: /Theme 3/ }));
    expect(swalTitles()).toContain('Switch to Theme 3?');
    expect(screen.getByTestId('tv-preview')).toHaveAttribute('data-theme', 'theme1');

    swalFire.mockResolvedValueOnce({ isConfirmed: true } as never);
    await user.click(screen.getByRole('button', { name: /Theme 3/ }));
    await waitFor(() =>
      expect(screen.getByTestId('tv-preview')).toHaveAttribute('data-theme', 'theme3')
    );
  });
});

describe('restoring a local draft for a saved layout', () => {
  function storeLocal(savedAt: number | undefined, name = 'Local Name') {
    const draft = { ...layoutToDraft(savedLayout, ''), name };
    localStorage.setItem(
      LOCAL_DRAFT_KEY,
      JSON.stringify(savedAt === undefined ? draft : { savedAt, draft })
    );
  }

  it('asks when the local copy is newer, and restores it on confirm', async () => {
    storeLocal(Date.parse(UPDATED_AT) + 60_000);
    swalFire.mockResolvedValueOnce({ isConfirmed: true } as never);
    renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    expect(swalTitles()).toContain('Restore unsaved changes?');
    expect(screen.getByPlaceholderText('e.g. Main Showroom')).toHaveValue('Local Name');
  });

  it('uses the server copy and drops the local one on discard', async () => {
    storeLocal(Date.parse(UPDATED_AT) + 60_000);
    swalFire.mockResolvedValueOnce({ isConfirmed: false, isDenied: true } as never);
    renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    expect(swalTitles()).toContain('Restore unsaved changes?');
    expect(screen.getByPlaceholderText('e.g. Main Showroom')).toHaveValue('Server Name');
    expect(localStorage.getItem(LOCAL_DRAFT_KEY)).toBeNull();
  });

  it('silently uses the server copy when the local copy is older', async () => {
    storeLocal(Date.parse(UPDATED_AT) - 60_000);
    renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    expect(swalFire).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText('e.g. Main Showroom')).toHaveValue('Server Name');
  });

  it('ignores an old-format local copy with no timestamp', async () => {
    storeLocal(undefined);
    renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    expect(swalFire).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText('e.g. Main Showroom')).toHaveValue('Server Name');
  });
});

describe('unsaved changes', () => {
  it('does not warn when nothing changed', async () => {
    const user = userEvent.setup();
    const { setActiveTab } = renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    expect(fireBeforeUnload()).toBe(false);
    await user.click(screen.getByRole('button', { name: /My Screens/ }));
    expect(swalFire).not.toHaveBeenCalled();
    expect(setActiveTab).toHaveBeenCalledWith('my-screens');
    expect(localStorage.getItem(LOCAL_DRAFT_KEY)).toBeNull();
  });

  it('warns on unload and asks before going to My Screens', async () => {
    const user = userEvent.setup();
    const { setActiveTab } = renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    await user.type(screen.getByPlaceholderText('e.g. Main Showroom'), ' edited');

    expect(fireBeforeUnload()).toBe(true);
    const stored = JSON.parse(localStorage.getItem(LOCAL_DRAFT_KEY) || 'null');
    expect(stored.draft.name).toBe('Server Name edited');
    expect(typeof stored.savedAt).toBe('number');

    await user.click(screen.getByRole('button', { name: /My Screens/ }));
    expect(swalTitles()).toContain('Discard unsaved changes?');
    expect(setActiveTab).not.toHaveBeenCalled();

    swalFire.mockResolvedValueOnce({ isConfirmed: true } as never);
    await user.click(screen.getByRole('button', { name: /My Screens/ }));
    await waitFor(() => expect(setActiveTab).toHaveBeenCalledWith('my-screens'));
  });

  it('asks before New Screen discards changes', async () => {
    const user = userEvent.setup();
    const { setEditingLayoutId } = renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    await user.type(screen.getByPlaceholderText('e.g. Main Showroom'), 'x');
    await user.click(screen.getByRole('button', { name: /New Screen/ }));
    expect(swalTitles()).toContain('Discard unsaved changes?');
    expect(setEditingLayoutId).not.toHaveBeenCalled();
  });

  it('is clean again after a successful save', async () => {
    const user = userEvent.setup();
    api.saveLayout.mockImplementation(async (body) => ({
      ...savedLayout,
      ...(body as object),
      layoutId: 'layout-1',
    }));
    renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    await waitForSlugCheck();
    await user.type(screen.getByPlaceholderText('e.g. Main Showroom'), ' v2');
    expect(fireBeforeUnload()).toBe(true);

    // The server now returns the saved name.
    api.layouts.mockResolvedValue([
      { ...savedLayout, name: 'Server Name v2', updatedAt: new Date().toISOString() } as never,
    ]);
    await user.click(screen.getByRole('button', { name: /Save Draft/ }));
    await waitFor(() => expect(api.saveLayout).toHaveBeenCalled());
    await waitForReady();
    await waitFor(() => expect(fireBeforeUnload()).toBe(false));
    expect(localStorage.getItem(LOCAL_DRAFT_KEY)).toBeNull();
    expect(swalFire).not.toHaveBeenCalled();
  });
});

describe('saving a new screen', () => {
  it('keeps the just-saved screen open instead of resetting to a blank form', async () => {
    const user = userEvent.setup();
    api.layouts.mockResolvedValue([]);
    api.saveLayout.mockImplementation(async (body) => ({
      ...savedLayout,
      ...(body as object),
      layoutId: 'layout-new',
      status: 'draft',
    }));
    // setEditingLayoutId is a mock, so the props keep the old (empty) id, like the stale
    // closure in the real page right after saving.
    renderBuilder();
    await waitForReady();
    await waitForSlugCheck();
    const nameInput = screen.getByPlaceholderText('e.g. Main Showroom');
    await user.clear(nameInput);
    await user.type(nameInput, 'Fresh Screen');
    await waitForSlugCheck();

    api.layouts.mockResolvedValue([
      {
        ...savedLayout,
        layoutId: 'layout-new',
        name: 'Fresh Screen',
        status: 'draft',
        updatedAt: new Date().toISOString(),
      } as never,
    ]);
    await user.click(screen.getByRole('button', { name: /Save Draft/ }));
    await waitFor(() => expect(api.saveLayout).toHaveBeenCalled());
    await waitFor(() => expect(api.layouts).toHaveBeenCalledTimes(2));
    await waitForReady();
    expect(screen.getByPlaceholderText('e.g. Main Showroom')).toHaveValue('Fresh Screen');
  });
});

describe('step 2: colours and branding', () => {
  it('shows main colour pickers that theme1 reads, under Global Colors', async () => {
    renderBuilder({ editingLayoutId: 'layout-1', step: 2 });
    await waitForReady();
    expect(screen.getByText('Global Colors', { selector: 'h4' })).toBeInTheDocument();
    for (const label of ['Company Name', 'Background', 'Buy Box Bg', 'Sell Text']) {
      expect(screen.getAllByText(label, { selector: 'label' }).length).toBeGreaterThan(0);
    }
  });

  it('hides pickers theme3 does not read', async () => {
    const stored = { ...layoutToDraft(savedLayout, ''), layoutId: '', selectedLayout: 'theme3' };
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), draft: stored }));
    renderBuilder({ step: 2 });
    await waitForReady();
    expect(screen.getByTestId('tv-preview')).toHaveAttribute('data-theme', 'theme3');
    expect(screen.queryByText('Global Colors')).not.toBeInTheDocument();
    expect(screen.queryByText('Buy Box Bg')).not.toBeInTheDocument();
    expect(screen.queryByText('Company Name')).not.toBeInTheDocument();
  });

  it('has Show logo / Show company name toggles wired to the preview', async () => {
    const user = userEvent.setup();
    renderBuilder({ editingLayoutId: 'layout-1', step: 2 });
    await waitForReady();
    const showLogo = screen.getByRole('checkbox', { name: 'Show logo' });
    const showName = screen.getByRole('checkbox', { name: 'Show company name' });
    expect(showLogo).toBeChecked();
    expect(showName).toBeChecked();
    await user.click(showLogo);
    expect(showLogo).not.toBeChecked();
    expect(screen.getByTestId('tv-preview')).toHaveAttribute('data-showlogo', 'false');
  });
});

describe('step 4: go live', () => {
  it('has no resolution toggle and an empty devices field for new screens', async () => {
    const user = userEvent.setup();
    renderBuilder();
    await waitForReady();
    await goToStep(user, 4);
    expect(screen.queryByRole('button', { name: /4K UHD/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Full HD$/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Assigned Devices')).toHaveValue('');
  });

  it('loads saved devices and publishes the edited list', async () => {
    const user = userEvent.setup();
    api.saveLayout.mockResolvedValue(savedLayout);
    api.publishLayout.mockResolvedValue({ liveUrl: 'http://screen.test/acme/x', screen: {} });
    const { setActiveTab } = renderBuilder({ editingLayoutId: 'layout-1', step: 4 });
    await waitForReady();
    await waitForSlugCheck();
    const input = screen.getByLabelText('Assigned Devices');
    expect(input).toHaveValue('Lobby TV, Counter');
    await user.clear(input);
    await user.type(input, 'Window,  Back Office ,');

    const panel = input.closest('aside') as HTMLElement;
    await user.click(within(panel).getByRole('button', { name: /Go Live/ }));
    await waitFor(() => expect(api.publishLayout).toHaveBeenCalled());
    expect(api.publishLayout).toHaveBeenCalledWith('layout-1', {
      assignedDevices: ['Window', 'Back Office'],
    });
    const payload = api.saveLayout.mock.calls[0][0] as { body: Record<string, unknown> };
    expect(payload.body.assignedDevices).toEqual(['Window', 'Back Office']);
    expect(payload.body).not.toHaveProperty('previewSize');
    expect(setActiveTab).toHaveBeenCalledWith('my-screens');
    expect(fireBeforeUnload()).toBe(false);
  });
});

describe('step navigation', () => {
  it('keeps step-1 validation and shows completed steps', async () => {
    const user = userEvent.setup();
    renderBuilder();
    await waitForReady();
    await waitForSlugCheck();

    expect(screen.getByRole('button', { name: 'Step 1: Setup & Theme (current)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Step 2: Customize' })).toBeVisible();

    const nameInput = screen.getByPlaceholderText('e.g. Main Showroom');
    await user.clear(nameInput);
    await user.click(screen.getByRole('button', { name: /Next: Customize Screen/ }));
    expect(screen.getByRole('button', { name: /Step 1: .*\(current\)/ })).toBeVisible();

    await user.type(nameInput, 'Lobby');
    await waitForSlugCheck();
    await user.click(screen.getByRole('button', { name: /Next: Customize Screen/ }));
    expect(screen.getByRole('button', { name: 'Step 1: Setup & Theme (complete)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Step 2: Customize (current)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Step 3: News & Content' })).toBeVisible();
  });

  it('marks every step complete for a live layout with no pending edits', async () => {
    renderBuilder({ editingLayoutId: 'layout-1' });
    await waitForReady();
    await waitForSlugCheck();
    expect(screen.getByRole('button', { name: 'Step 4: Go Live (complete)' })).toBeVisible();
    await act(async () => {
      fireEvent.change(screen.getByPlaceholderText('e.g. Main Showroom'), {
        target: { value: 'Changed' },
      });
    });
    expect(screen.getByRole('button', { name: 'Step 4: Go Live' })).toBeVisible();
  });
});
