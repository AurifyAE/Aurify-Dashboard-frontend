import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScreenLayout } from '@/lib/api/marketplace';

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

const layoutsMock = vi.mocked(marketplaceApi.layouts);
const deleteLayoutMock = vi.mocked(marketplaceApi.deleteLayout);
const swalFire = vi.mocked(Swal.fire);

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
const publishedWithEdits = makeLayout({
  layoutId: 'p2',
  name: 'Window Display',
  screenSlug: 'window',
  status: 'published',
  merchantSlug: 'acme',
  hasUnpublishedChanges: true,
});

const NOT_LIVE_NOTICE = /saved changes that are not live yet/i;

function renderTab() {
  const onEditLayout = vi.fn();
  const onCreateNew = vi.fn();
  render(<MyScreensTab onEditLayout={onEditLayout} onCreateNew={onCreateNew} />);
  return { onEditLayout, onCreateNew };
}

/** The card element for a screen, found via its name heading. */
async function findCard(name: string) {
  const heading = await screen.findByRole('heading', { name });
  let el: HTMLElement | null = heading;
  // Walk up to the card root: the first ancestor that also contains the action buttons.
  while (el && !within(el).queryByRole('button', { name: /delete/i })) {
    el = el.parentElement;
  }
  if (!el) throw new Error(`Card for "${name}" not found`);
  return el;
}

beforeEach(() => {
  vi.mocked(marketplaceApi.publishLayout).mockReset();
  layoutsMock.mockReset();
  deleteLayoutMock.mockReset();
  swalFire.mockReset();
  swalFire.mockResolvedValue({ isConfirmed: false, isDenied: false, isDismissed: true });
});

describe('MyScreensTab', () => {
  it('shows a loading state, then the empty state when there are no screens', async () => {
    layoutsMock.mockResolvedValueOnce([]);
    const { onCreateNew } = renderTab();

    expect(screen.getByText(/loading screens/i)).toBeInTheDocument();
    expect(await screen.findByText(/no screens yet/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /open screen builder/i }));
    expect(onCreateNew).toHaveBeenCalledTimes(1);
  });

  it('shows the API error message when screens fail to load', async () => {
    layoutsMock.mockRejectedValueOnce(new Error('Network down'));
    renderTab();

    expect(await screen.findByText('Network down')).toBeInTheDocument();
  });

  it('renders one card per screen with its name and slug', async () => {
    layoutsMock.mockResolvedValueOnce([draft, published, publishedWithEdits]);
    renderTab();

    expect(await screen.findByRole('heading', { name: 'Lobby Draft' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Showroom' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Window Display' })).toBeInTheDocument();
    expect(screen.getByText('/lobby')).toBeInTheDocument();
    expect(screen.getByText('/showroom')).toBeInTheDocument();
  });

  it('tells the user a draft has no live URL yet and offers to publish it', async () => {
    layoutsMock.mockResolvedValueOnce([draft]);
    const { onEditLayout } = renderTab();
    const card = await findCard('Lobby Draft');

    expect(within(card).getByText(/draft/i, { selector: 'span' })).toBeInTheDocument();
    expect(within(card).getByText(/publish it to get your live url/i)).toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: /view live/i })).not.toBeInTheDocument();
    expect(within(card).queryByText(NOT_LIVE_NOTICE)).not.toBeInTheDocument();

    // Publishing asks for confirmation first (cancelled here) and never opens the builder.
    await userEvent.click(within(card).getByRole('button', { name: /^publish$/i }));
    expect(swalFire).toHaveBeenCalledTimes(1);
    expect(marketplaceApi.publishLayout).not.toHaveBeenCalled();
    expect(onEditLayout).not.toHaveBeenCalled();
  });

  it('shows the live URL and a View Live link for an up-to-date published screen', async () => {
    layoutsMock.mockResolvedValueOnce([published]);
    renderTab();
    const card = await findCard('Showroom');

    expect(within(card).getByText(/published/i, { selector: 'span' })).toBeInTheDocument();
    const link = within(card).getByRole('link', { name: /view live/i });
    expect(link.getAttribute('href')).toMatch(/\/acme\/showroom$/);
    expect(link).toHaveAttribute('target', '_blank');
    expect(within(card).getByTitle(link.getAttribute('href')!)).toBeInTheDocument();
    expect(within(card).queryByText(NOT_LIVE_NOTICE)).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /publish/i })).not.toBeInTheDocument();
  });

  it('warns that saved edits are not live yet and offers Publish Changes', async () => {
    layoutsMock.mockResolvedValueOnce([publishedWithEdits]);
    const { onEditLayout } = renderTab();
    const card = await findCard('Window Display');

    const notice = within(card).getByText(NOT_LIVE_NOTICE);
    expect(notice.className).toMatch(/amber/);
    // The old version is still on air, so it can still be viewed.
    expect(within(card).getByRole('link', { name: /view live/i })).toBeInTheDocument();

    // Publishing asks for confirmation first (cancelled here) and never opens the builder.
    await userEvent.click(within(card).getByRole('button', { name: /publish changes/i }));
    expect(swalFire).toHaveBeenCalledTimes(1);
    expect(marketplaceApi.publishLayout).not.toHaveBeenCalled();
    expect(onEditLayout).not.toHaveBeenCalled();
  });

  it('never shows the "not live yet" notice on drafts, even if the flag is set', async () => {
    layoutsMock.mockResolvedValueOnce([
      makeLayout({ layoutId: 'd2', name: 'Odd Draft', hasUnpublishedChanges: true }),
    ]);
    renderTab();
    const card = await findCard('Odd Draft');

    expect(within(card).queryByText(NOT_LIVE_NOTICE)).not.toBeInTheDocument();
  });

  it('opens the editor from Edit and starts a new screen from New Screen', async () => {
    layoutsMock.mockResolvedValueOnce([published]);
    const { onEditLayout, onCreateNew } = renderTab();
    const card = await findCard('Showroom');

    await userEvent.click(within(card).getByRole('button', { name: /edit/i }));
    expect(onEditLayout).toHaveBeenCalledWith('p1');

    await userEvent.click(screen.getByRole('button', { name: /new screen/i }));
    expect(onCreateNew).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen when the delete confirmation is cancelled', async () => {
    layoutsMock.mockResolvedValueOnce([draft, published]);
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /delete/i }));

    expect(swalFire).toHaveBeenCalledTimes(1);
    expect(swalFire.mock.calls[0][0]).toMatchObject({
      text: expect.stringContaining('Lobby Draft'),
      showCancelButton: true,
    });
    expect(deleteLayoutMock).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Lobby Draft' })).toBeInTheDocument();
  });

  it('deletes the screen and removes its card after confirmation', async () => {
    layoutsMock.mockResolvedValueOnce([draft, published]);
    deleteLayoutMock.mockResolvedValueOnce(undefined);
    swalFire.mockResolvedValueOnce({ isConfirmed: true, isDenied: false, isDismissed: false });
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /delete/i }));

    expect(deleteLayoutMock).toHaveBeenCalledWith('d1');
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Lobby Draft' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('heading', { name: 'Showroom' })).toBeInTheDocument();
  });

  it('keeps the card and shows an error dialog when the delete request fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    layoutsMock.mockResolvedValueOnce([draft]);
    deleteLayoutMock.mockRejectedValueOnce(new Error('boom'));
    swalFire.mockResolvedValueOnce({ isConfirmed: true, isDenied: false, isDismissed: false });
    renderTab();
    const card = await findCard('Lobby Draft');

    await userEvent.click(within(card).getByRole('button', { name: /delete/i }));

    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(2));
    expect(swalFire.mock.calls[1]).toContain('error');
    expect(screen.getByRole('heading', { name: 'Lobby Draft' })).toBeInTheDocument();
  });
});
