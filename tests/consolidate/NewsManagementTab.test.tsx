import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MerchantNews } from '@/lib/api/marketplace';

vi.mock('@/lib/api/marketplace', () => ({
  marketplaceApi: {
    news: vi.fn(),
    saveNews: vi.fn(),
    deleteNews: vi.fn(),
  },
}));

vi.mock('sweetalert2', () => ({
  default: { fire: vi.fn() },
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}));

vi.mock('@/components/dashboard/DashboardShell', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dashboard-shell">{children}</div>
  ),
}));

import NewsManagementTab from '@/app/dashboard/screen-builder/NewsManagementTab';
import NewsManagementPage from '@/app/dashboard/news-management/page';
import { marketplaceApi } from '@/lib/api/marketplace';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';

const newsMock = vi.mocked(marketplaceApi.news);
const saveNewsMock = vi.mocked(marketplaceApi.saveNews);
const deleteNewsMock = vi.mocked(marketplaceApi.deleteNews);
const swalFire = vi.mocked(Swal.fire);
const toastSuccess = vi.mocked(toast.success);
const toastError = vi.mocked(toast.error);

type NewsItem = MerchantNews & { startDate?: string; endDate?: string };

function makeNews(overrides: Partial<NewsItem>): NewsItem {
  return {
    _id: 'n1',
    title: 'Item',
    content: '',
    type: 'Announcements',
    priority: 1,
    active: true,
    placement: 'Bottom Ticker',
    ...overrides,
  };
}

const lowPriority = makeNews({ _id: 'low', title: 'Low priority note', priority: 1 });
const promo = makeNews({
  _id: 'promo',
  title: 'Gold coin promo',
  content: 'Buy two get one free',
  type: 'Promotions',
  placement: 'Top Ticker',
  priority: 5,
  active: false,
  startDate: '2027-01-05T00:00:00.000Z',
  endDate: '2027-01-20T00:00:00.000Z',
});

/** Article card for an item, found via its title heading. */
async function findCard(title: string) {
  const heading = await screen.findByRole('heading', { name: title });
  const card = heading.closest('article');
  if (!card) throw new Error(`Card for "${title}" not found`);
  return card as HTMLElement;
}

beforeEach(() => {
  newsMock.mockReset();
  saveNewsMock.mockReset();
  deleteNewsMock.mockReset();
  swalFire.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();
  swalFire.mockResolvedValue({ isConfirmed: false, isDenied: false, isDismissed: true });
  saveNewsMock.mockResolvedValue(makeNews({}));
  deleteNewsMock.mockResolvedValue({ success: true, message: 'ok' });
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

describe('NewsManagementTab (standalone)', () => {
  it('shows a loading state, then the empty state', async () => {
    newsMock.mockResolvedValue([]);
    render(<NewsManagementTab />);
    expect(screen.getByText(/loading news/i)).toBeInTheDocument();
    expect(await screen.findByText(/no news items yet/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'News Management' })).toBeInTheDocument();
  });

  it('lists items highest priority first with type, placement, status, priority and dates', async () => {
    newsMock.mockResolvedValue([lowPriority, promo]);
    render(<NewsManagementTab />);

    const card = await findCard('Gold coin promo');
    expect(within(card).getByText('Promotions')).toBeInTheDocument();
    expect(within(card).getByText('Top Ticker')).toBeInTheDocument();
    expect(within(card).getByText('Inactive')).toBeInTheDocument();
    expect(within(card).getByText('P5')).toBeInTheDocument();
    expect(within(card).getByText('Buy two get one free')).toBeInTheDocument();
    expect(within(card).getByText(/2027-01-05/)).toBeInTheDocument();

    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(['Gold coin promo', 'Low priority note']);
  });

  it('reports a load failure with a toast', async () => {
    newsMock.mockRejectedValue(new Error('Network down'));
    render(<NewsManagementTab />);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Network down'));
  });

  it('creates an item with every field (title, content, priority, active, dates)', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([]);
    render(<NewsManagementTab />);
    await screen.findByText(/no news items yet/i);

    await user.click(screen.getByRole('button', { name: /add news/i }));
    expect(screen.getByRole('heading', { name: 'Create News Item' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Title'), 'Rates update');
    await user.type(screen.getByLabelText('Content'), 'Gold up 2%');
    const priority = screen.getByLabelText(/priority/i);
    await user.clear(priority);
    await user.type(priority, '4');
    await user.type(screen.getByLabelText(/start date/i), '2027-02-01');
    await user.type(screen.getByLabelText(/end date/i), '2027-02-10');
    const activeSwitch = screen.getByRole('switch', { name: 'Active' });
    await user.click(activeSwitch);
    expect(activeSwitch).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('button', { name: /save news item/i }));

    await waitFor(() => expect(saveNewsMock).toHaveBeenCalledTimes(1));
    expect(saveNewsMock).toHaveBeenCalledWith(
      {
        title: 'Rates update',
        content: 'Gold up 2%',
        type: 'Announcements',
        priority: 4,
        active: false,
        placement: 'Bottom Ticker',
        startDate: '2027-02-01',
        endDate: '2027-02-10',
      },
      undefined
    );
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('News item added successfully.'));
    expect(newsMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('heading', { name: 'Create News Item' })).not.toBeInTheDocument();
  });

  it('accepts content without a title, but rejects an empty item', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([]);
    render(<NewsManagementTab />);
    await screen.findByText(/no news items yet/i);
    await user.click(screen.getByRole('button', { name: /add news/i }));

    await user.click(screen.getByRole('button', { name: /save news item/i }));
    expect(toastError).toHaveBeenCalledWith('Either title or content is required.');
    expect(saveNewsMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Content'), 'Ticker only text');
    await user.click(screen.getByRole('button', { name: /save news item/i }));
    await waitFor(() => expect(saveNewsMock).toHaveBeenCalledTimes(1));
  });

  it('rejects an end date before the start date', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([]);
    render(<NewsManagementTab />);
    await screen.findByText(/no news items yet/i);
    await user.click(screen.getByRole('button', { name: /add news/i }));
    await user.type(screen.getByLabelText('Title'), 'Bad dates');
    await user.type(screen.getByLabelText(/start date/i), '2027-03-10');
    await user.type(screen.getByLabelText(/end date/i), '2027-03-01');
    await user.click(screen.getByRole('button', { name: /save news item/i }));
    expect(toastError).toHaveBeenCalledWith('End date cannot be before the start date.');
    expect(saveNewsMock).not.toHaveBeenCalled();
  });

  it('edits an item without resetting its type, placement, priority, status or dates', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([promo]);
    render(<NewsManagementTab />);
    const card = await findCard('Gold coin promo');

    await user.click(within(card).getByRole('button', { name: /edit gold coin promo/i }));
    expect(screen.getByRole('heading', { name: 'Edit News Item' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Gold coin promo');
    expect(screen.getByLabelText(/priority/i)).toHaveValue(5);
    expect(screen.getByLabelText(/start date/i)).toHaveValue('2027-01-05');
    expect(screen.getByRole('switch', { name: 'Active' })).toHaveAttribute('aria-checked', 'false');

    const title = screen.getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Gold coin promo v2');
    await user.click(screen.getByRole('button', { name: /save news item/i }));

    await waitFor(() =>
      expect(saveNewsMock).toHaveBeenCalledWith(
        {
          title: 'Gold coin promo v2',
          content: 'Buy two get one free',
          type: 'Promotions',
          priority: 5,
          active: false,
          placement: 'Top Ticker',
          startDate: '2027-01-05',
          endDate: '2027-01-20',
        },
        'promo'
      )
    );
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('News item updated successfully.')
    );
  });

  it('shows the API error when saving fails and keeps the form open', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([]);
    saveNewsMock.mockRejectedValue(new Error('Failed to save news'));
    render(<NewsManagementTab />);
    await screen.findByText(/no news items yet/i);
    await user.click(screen.getByRole('button', { name: /add news/i }));
    await user.type(screen.getByLabelText('Title'), 'Will fail');
    await user.click(screen.getByRole('button', { name: /save news item/i }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Failed to save news'));
    expect(screen.getByLabelText('Title')).toHaveValue('Will fail');
  });

  it('asks for confirmation before deleting and does nothing on cancel', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([promo]);
    render(<NewsManagementTab />);
    const card = await findCard('Gold coin promo');

    await user.click(within(card).getByRole('button', { name: /delete gold coin promo/i }));
    expect(swalFire).toHaveBeenCalledTimes(1);
    expect(deleteNewsMock).not.toHaveBeenCalled();
  });

  it('deletes after confirmation and reloads the queue', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValueOnce([promo]).mockResolvedValueOnce([]);
    swalFire.mockResolvedValue({ isConfirmed: true, isDenied: false, isDismissed: false });
    render(<NewsManagementTab />);
    const card = await findCard('Gold coin promo');

    await user.click(within(card).getByRole('button', { name: /delete gold coin promo/i }));
    await waitFor(() => expect(deleteNewsMock).toHaveBeenCalledWith('promo'));
    expect(await screen.findByText(/no news items yet/i)).toBeInTheDocument();
    expect(toastSuccess).toHaveBeenCalledWith('News item deleted successfully.');
  });

  it('reports a failed delete', async () => {
    const user = userEvent.setup();
    newsMock.mockResolvedValue([promo]);
    swalFire.mockResolvedValue({ isConfirmed: true, isDenied: false, isDismissed: false });
    deleteNewsMock.mockRejectedValue(new Error('Failed to delete news'));
    render(<NewsManagementTab />);
    const card = await findCard('Gold coin promo');
    await user.click(within(card).getByRole('button', { name: /delete gold coin promo/i }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Failed to delete news'));
  });
});

describe('NewsManagementTab (embedded in the screen builder)', () => {
  it('hides the page header and uses the compact add button', async () => {
    newsMock.mockResolvedValue([]);
    render(<NewsManagementTab isEmbedded onUpdate={vi.fn()} />);
    await screen.findByText(/no news items yet/i);
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add news item/i })).toBeInTheDocument();
  });

  it('calls onUpdate after saving and after deleting', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    newsMock.mockResolvedValue([promo]);
    swalFire.mockResolvedValue({ isConfirmed: true, isDenied: false, isDismissed: false });
    render(<NewsManagementTab isEmbedded onUpdate={onUpdate} />);
    await findCard('Gold coin promo');

    await user.click(screen.getByRole('button', { name: /add news item/i }));
    await user.type(screen.getByLabelText('Title'), 'From the builder');
    await user.click(screen.getByRole('button', { name: /save news item/i }));
    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1));

    const card = await findCard('Gold coin promo');
    await user.click(within(card).getByRole('button', { name: /delete gold coin promo/i }));
    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(2));
  });
});

describe('/dashboard/news-management page', () => {
  it('renders the shared News Management component inside DashboardShell', async () => {
    newsMock.mockResolvedValue([lowPriority]);
    render(<NewsManagementPage />);
    const shell = screen.getByTestId('dashboard-shell');
    expect(
      within(shell).getByRole('heading', { level: 1, name: 'News Management' })
    ).toBeInTheDocument();
    expect(await within(shell).findByText('Low priority note')).toBeInTheDocument();
  });
});
