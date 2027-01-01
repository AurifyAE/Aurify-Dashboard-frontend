import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayoutVersion, ScreenLayout } from '@/lib/api/marketplace';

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
  default: { fire: vi.fn(), isVisible: vi.fn(() => false) },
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

const draft = makeLayout({ layoutId: 'd1', name: 'Lobby Draft', screenSlug: 'lobby' });
const published = makeLayout({
  layoutId: 'p1',
  name: 'Showroom',
  screenSlug: 'showroom',
  status: 'published',
  merchantSlug: 'acme',
});

const versions: LayoutVersion[] = [
  {
    version: 3,
    createdAt: '2026-12-20T10:00:00.000Z',
    name: 'Showroom',
    screenSlug: 'showroom',
    theme: 'classic',
  },
  {
    version: 2,
    createdAt: '2026-11-02T08:30:00.000Z',
    name: 'Showroom Old',
    screenSlug: 'showroom-old',
    theme: 'modern',
  },
];

async function findCard(name: string) {
  const heading = await screen.findByRole('heading', { name });
  let el: HTMLElement | null = heading;
  while (el && !within(el).queryByRole('button', { name: /delete/i })) {
    el = el.parentElement;
  }
  if (!el) throw new Error(`Card for "${name}" not found`);
  return el;
}

async function openHistory() {
  render(<MyScreensTab onEditLayout={vi.fn()} onCreateNew={vi.fn()} />);
  const card = await findCard('Showroom');
  await userEvent.click(within(card).getByRole('button', { name: /version history/i }));
  return screen.getByRole('dialog', { name: /version history/i });
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  swalFire.mockReset();
  swalFire.mockResolvedValue(DISMISSED);
});

describe('Version history', () => {
  it('is only offered for screens that have been published', async () => {
    api.layouts.mockResolvedValueOnce([draft, published]);
    render(<MyScreensTab onEditLayout={vi.fn()} onCreateNew={vi.fn()} />);

    const draftCard = await findCard('Lobby Draft');
    const publishedCard = await findCard('Showroom');
    expect(
      within(draftCard).queryByRole('button', { name: /version history/i })
    ).not.toBeInTheDocument();
    expect(
      within(publishedCard).getByRole('button', { name: /version history/i })
    ).toBeInTheDocument();
  });

  it('lists versions with number, date, name and theme', async () => {
    api.layouts.mockResolvedValueOnce([published]);
    api.layoutVersions.mockResolvedValueOnce(versions);
    const dialog = await openHistory();

    expect(api.layoutVersions).toHaveBeenCalledWith('p1');
    expect(await within(dialog).findByText('v3')).toBeInTheDocument();
    expect(within(dialog).getByText('v2')).toBeInTheDocument();
    expect(within(dialog).getByText('Showroom Old')).toBeInTheDocument();
    expect(within(dialog).getByText(/classic/)).toBeInTheDocument();
    expect(within(dialog).getByText(/modern/)).toBeInTheDocument();
    // Each row shows its publish date.
    expect(within(dialog).getAllByText(/2026/)).toHaveLength(2);
    expect(within(dialog).getAllByRole('button', { name: /restore version/i })).toHaveLength(2);
  });

  it('shows an empty state and API errors', async () => {
    api.layouts.mockResolvedValue([published]);
    api.layoutVersions.mockResolvedValueOnce([]);
    let dialog = await openHistory();
    expect(await within(dialog).findByText(/no published versions yet/i)).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: /close version history/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    api.layoutVersions.mockRejectedValueOnce(new Error('Layout not found'));
    const card = await findCard('Showroom');
    await userEvent.click(within(card).getByRole('button', { name: /version history/i }));
    dialog = screen.getByRole('dialog', { name: /version history/i });
    expect(await within(dialog).findByText('Layout not found')).toBeInTheDocument();
  });

  it('closes with Escape', async () => {
    api.layouts.mockResolvedValueOnce([published]);
    api.layoutVersions.mockResolvedValueOnce(versions);
    await openHistory();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the modal open when Escape closes a SweetAlert dialog on top of it', async () => {
    api.layouts.mockResolvedValueOnce([published]);
    api.layoutVersions.mockResolvedValueOnce(versions);
    await openHistory();

    vi.mocked(Swal.isVisible).mockReturnValue(true);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: /version history/i })).toBeInTheDocument();
    vi.mocked(Swal.isVisible).mockReturnValue(false);
  });

  it('does not restore when the confirmation is cancelled', async () => {
    api.layouts.mockResolvedValueOnce([published]);
    api.layoutVersions.mockResolvedValueOnce(versions);
    const dialog = await openHistory();

    await userEvent.click(
      await within(dialog).findByRole('button', { name: /restore version 2/i })
    );

    expect(swalFire).toHaveBeenCalledTimes(1);
    expect(swalFire.mock.calls[0][0]).toMatchObject({
      title: expect.stringMatching(/restore version 2/i),
      showCancelButton: true,
    });
    expect(api.restoreLayoutVersion).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('restores after confirmation, says it is not live yet and refreshes the list', async () => {
    api.layouts
      .mockResolvedValueOnce([published])
      .mockResolvedValueOnce([{ ...published, hasUnpublishedChanges: true }]);
    api.layoutVersions.mockResolvedValueOnce(versions);
    api.restoreLayoutVersion.mockResolvedValueOnce({ ...published, hasUnpublishedChanges: true });
    swalFire.mockResolvedValueOnce(CONFIRMED);
    const dialog = await openHistory();

    await userEvent.click(
      await within(dialog).findByRole('button', { name: /restore version 2/i })
    );

    await waitFor(() => expect(api.restoreLayoutVersion).toHaveBeenCalledWith('p1', 2));
    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(2));
    const success = swalFire.mock.calls[1][0] as SwalOptions;
    expect(success.icon).toBe('success');
    expect(success.text).toMatch(/saved but not live/i);
    expect(success.text).toMatch(/publish/i);

    await waitFor(() => expect(api.layouts).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const card = await findCard('Showroom');
    expect(
      await within(card).findByRole('button', { name: /publish changes/i })
    ).toBeInTheDocument();
  });

  it('shows the error (e.g. slug conflict) and keeps the modal open when restore fails', async () => {
    api.layouts.mockResolvedValueOnce([published]);
    api.layoutVersions.mockResolvedValueOnce(versions);
    api.restoreLayoutVersion.mockRejectedValueOnce(
      new Error('Screen slug "showroom-old" is already used by another screen')
    );
    swalFire.mockResolvedValueOnce(CONFIRMED);
    const dialog = await openHistory();

    await userEvent.click(
      await within(dialog).findByRole('button', { name: /restore version 2/i })
    );

    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(2));
    const [title, text, icon] = swalFire.mock.calls[1] as unknown as string[];
    expect(title).toMatch(/restore failed/i);
    expect(text).toMatch(/already used/i);
    expect(icon).toBe('error');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(api.layouts).toHaveBeenCalledTimes(1);
  });
});
