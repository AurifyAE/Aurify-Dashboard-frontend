import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Merchant, ScreenLayout } from '@/lib/api/marketplace';

vi.mock('@/lib/api/marketplace', () => ({
  marketplaceApi: {
    layouts: vi.fn(),
    deleteLayout: vi.fn(),
    publishLayout: vi.fn(),
    layoutVersions: vi.fn(),
    restoreLayoutVersion: vi.fn(),
  },
}));

vi.mock('sweetalert2', () => ({
  default: { fire: vi.fn() },
}));

import MyScreensTab from '@/app/dashboard/screen-builder/MyScreensTab';
import { marketplaceApi } from '@/lib/api/marketplace';
import Swal from 'sweetalert2';

const api = vi.mocked(marketplaceApi);
const swalFire = vi.mocked(Swal.fire);

type SwalResult = Awaited<ReturnType<typeof Swal.fire>>;
type SwalOptions = {
  title?: string;
  text?: string;
  html?: string;
  icon?: string;
  showCancelButton?: boolean;
};

const CONFIRMED = { isConfirmed: true, isDenied: false, isDismissed: false } as SwalResult;
const DISMISSED = { isConfirmed: false, isDenied: false, isDismissed: true } as SwalResult;

function makeLayout(overrides: Partial<ScreenLayout> & { merchantSlug?: string }): ScreenLayout {
  return {
    layoutId: 'layout-1',
    name: 'Screen',
    screenSlug: 'screen',
    widgets: [],
    styles: {},
    status: 'draft',
    ...overrides,
  };
}

const draft = makeLayout({
  layoutId: 'd1',
  name: 'Lobby Draft',
  screenSlug: 'lobby',
  // The builder saves devices in body.assignedDevices (ScreenLayout has no top-level field).
  body: { assignedDevices: ['tv-1'] },
});
const published = makeLayout({
  layoutId: 'p1',
  name: 'Showroom',
  screenSlug: 'showroom',
  status: 'published',
  merchantSlug: 'acme',
});
const publishedWithEdits = makeLayout({
  layoutId: 'p2',
  name: 'Window Display',
  screenSlug: 'window',
  status: 'published',
  merchantSlug: 'acme',
  hasUnpublishedChanges: true,
});

function makeMerchant(overrides: Partial<Merchant> = {}): Merchant {
  return {
    merchantId: 'm1',
    companyName: 'Acme',
    slug: 'acme',
    email: 'a@acme.test',
    status: 'Active',
    services: {},
    branding: {},
    visibility: {},
    maxScreens: 3,
    ...overrides,
  };
}

function renderTab(merchant?: Merchant | null) {
  const onEditLayout = vi.fn();
  const onCreateNew = vi.fn();
  render(
    <MyScreensTab onEditLayout={onEditLayout} onCreateNew={onCreateNew} merchant={merchant} />
  );
  return { onEditLayout, onCreateNew };
}

async function findCard(name: string) {
  const heading = await screen.findByRole('heading', { name });
  let el: HTMLElement | null = heading;
  while (el && !within(el).queryByRole('button', { name: /delete/i })) {
    el = el.parentElement;
  }
  if (!el) throw new Error(`Card for "${name}" not found`);
  return el;
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  swalFire.mockReset();
  swalFire.mockResolvedValue(DISMISSED);
});

describe('MyScreensTab direct publishing', () => {
  it('publishes a draft after confirmation, shows the live URL and refreshes the list', async () => {
    api.layouts
      .mockResolvedValueOnce([draft])
      .mockResolvedValueOnce([
        { ...draft, status: 'published', merchantSlug: 'acme' } as ScreenLayout,
      ]);
    api.publishLayout.mockResolvedValueOnce({
      liveUrl: 'https://screen.example/acme/lobby',
      screen: {},
    });
    swalFire.mockResolvedValueOnce(CONFIRMED);
    const { onEditLayout } = renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /^publish$/i }));

    expect(swalFire.mock.calls[0][0]).toMatchObject({
      title: expect.stringMatching(/publish screen/i),
      showCancelButton: true,
    });
    await waitFor(() =>
      expect(api.publishLayout).toHaveBeenCalledWith('d1', { assignedDevices: ['tv-1'] })
    );
    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(2));
    const success = swalFire.mock.calls[1][0] as SwalOptions;
    expect(success.icon).toBe('success');
    expect(success.html).toContain('https://screen.example/acme/lobby');
    await waitFor(() => expect(api.layouts).toHaveBeenCalledTimes(2));
    expect(onEditLayout).not.toHaveBeenCalled();
    // After the refresh the card is published, so Version history becomes available.
    expect(
      await within(await findCard('Lobby Draft')).findByRole('button', {
        name: /version history/i,
      })
    ).toBeInTheDocument();
  });

  it('publishes pending changes with an empty device list when none are assigned', async () => {
    api.layouts.mockResolvedValue([publishedWithEdits]);
    api.publishLayout.mockResolvedValueOnce({ liveUrl: 'https://x/acme/window', screen: {} });
    swalFire.mockResolvedValueOnce(CONFIRMED);
    renderTab();
    const card = await findCard('Window Display');

    await userEvent.click(within(card).getByRole('button', { name: /publish changes/i }));

    expect(swalFire.mock.calls[0][0]).toMatchObject({
      title: expect.stringMatching(/publish changes/i),
    });
    await waitFor(() =>
      expect(api.publishLayout).toHaveBeenCalledWith('p2', { assignedDevices: [] })
    );
  });

  it('does nothing when the publish confirmation is cancelled', async () => {
    api.layouts.mockResolvedValueOnce([draft]);
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /^publish$/i }));

    expect(swalFire).toHaveBeenCalledTimes(1);
    expect(api.publishLayout).not.toHaveBeenCalled();
    expect(api.layouts).toHaveBeenCalledTimes(1);
  });

  it('explains clearly when the merchant is not Active', async () => {
    api.layouts.mockResolvedValueOnce([draft]);
    api.publishLayout.mockRejectedValueOnce(new Error('Merchant must be Active before going live'));
    swalFire.mockResolvedValueOnce(CONFIRMED);
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /^publish$/i }));

    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(2));
    const [title, text, icon] = swalFire.mock.calls[1] as unknown as string[];
    expect(title).toMatch(/publish failed/i);
    expect(text).toMatch(/account is not active/i);
    expect(icon).toBe('error');
    // The list is not refreshed and the card stays a draft.
    expect(api.layouts).toHaveBeenCalledTimes(1);
    expect(within(card).getByRole('button', { name: /^publish$/i })).toBeEnabled();
  });

  it('shows the server message for other publish errors', async () => {
    api.layouts.mockResolvedValueOnce([draft]);
    api.publishLayout.mockRejectedValueOnce(
      new Error('Theme or layout selected validation failed')
    );
    swalFire.mockResolvedValueOnce(CONFIRMED);
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /^publish$/i }));

    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(2));
    expect(swalFire.mock.calls[1][1]).toBe('Theme or layout selected validation failed');
  });

  it('keeps a separate Edit button that opens the builder', async () => {
    api.layouts.mockResolvedValueOnce([draft]);
    const { onEditLayout } = renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /^edit$/i }));
    expect(onEditLayout).toHaveBeenCalledWith('d1');
    expect(api.publishLayout).not.toHaveBeenCalled();
  });
});

describe('MyScreensTab plan usage', () => {
  it('shows "X of Y screens used" and keeps New Screen enabled below the limit', async () => {
    api.layouts.mockResolvedValueOnce([draft, published]);
    const { onCreateNew } = renderTab(makeMerchant({ maxScreens: 3 }));

    expect(await screen.findByText('2 of 3 screens used')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /new screen/i });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onCreateNew).toHaveBeenCalledTimes(1);
  });

  it('disables New Screen with an explanation when the limit is reached', async () => {
    api.layouts.mockResolvedValueOnce([draft, published]);
    const { onCreateNew } = renderTab(makeMerchant({ maxScreens: 2 }));

    expect(await screen.findByText('2 of 2 screens used')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /new screen/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/your plan allows 2 screens/i);
    await userEvent.click(button);
    expect(onCreateNew).not.toHaveBeenCalled();
  });

  it('treats a missing maxScreens as a limit of 1', async () => {
    api.layouts.mockResolvedValueOnce([draft]);
    renderTab(makeMerchant({ maxScreens: undefined }));

    expect(await screen.findByText('1 of 1 screens used')).toBeInTheDocument();
    expect(screen.getByText(/your plan allows 1 screen\./i)).toBeInTheDocument();
  });

  it('does not show usage or block creation when the merchant is unknown', async () => {
    api.layouts.mockResolvedValueOnce([draft, published]);
    renderTab(null);

    await findCard('Lobby Draft');
    expect(screen.queryByTestId('screen-usage')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /new screen/i })).toBeEnabled();
  });
});

describe('MyScreensTab delete confirmation', () => {
  it('warns that deleting a live screen takes the TV offline', async () => {
    api.layouts.mockResolvedValueOnce([published]);
    renderTab();
    const card = await findCard('Showroom');

    await userEvent.click(within(card).getByRole('button', { name: /delete/i }));

    const options = swalFire.mock.calls[0][0] as SwalOptions;
    expect(options.title).toMatch(/live screen/i);
    expect(options.text).toMatch(/takes the TV screen .* offline/i);
    expect(options.text).toContain('/acme/showroom');
    expect(options.showCancelButton).toBe(true);
    expect(api.deleteLayout).not.toHaveBeenCalled();
  });

  it('keeps the simple message for drafts', async () => {
    api.layouts.mockResolvedValueOnce([draft]);
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /delete/i }));

    const options = swalFire.mock.calls[0][0] as SwalOptions;
    expect(options.title).toBe('Delete Screen?');
    expect(options.text).toContain('Lobby Draft');
    expect(options.text).not.toMatch(/offline/i);
  });
});
