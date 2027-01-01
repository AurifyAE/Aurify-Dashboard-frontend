import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Merchant } from '@/lib/api/marketplace';

vi.mock('@/lib/api/marketplace', () => ({
  marketplaceApi: {
    myMerchant: vi.fn(),
    registerMerchant: vi.fn(),
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    checkMerchantSlug: vi.fn(),
  },
}));

vi.mock('@/components/dashboard/DashboardShell', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dashboard-shell">{children}</div>
  ),
}));

import MerchantProfileTab from '@/app/dashboard/screen-builder/MerchantProfileTab';
import MerchantProfilePage from '@/app/dashboard/merchant-profile/page';
import { marketplaceApi } from '@/lib/api/marketplace';

const api = vi.mocked(marketplaceApi);

const merchant: Merchant & { businessType: string } = {
  merchantId: 'm1',
  companyName: 'Acme Gold',
  slug: 'acme',
  email: 'owner@acme.test',
  phone: '+971 1',
  whatsapp: '+971 2',
  country: 'United Arab Emirates',
  city: 'Dubai',
  status: 'Active',
  services: { tvDisplay: true, mobileApp: true, website: false },
  branding: { primaryColor: '#111111' },
  visibility: {},
  maxScreens: 3,
  serviceEndDate: '2027-12-31T00:00:00.000Z',
  businessType: 'Bullion Dealer',
};

const profile = {
  about: 'Family business',
  website: 'https://acme.test',
  address: 'Gold Souk',
  socialLinks: { instagram: 'https://instagram.com/acme' },
  businessHours: { saturday: '10:00 - 22:00' },
  branches: [{ name: 'Deira', city: 'Dubai' }],
};

function readyApi(m = merchant, p: Record<string, unknown> = profile) {
  api.myMerchant.mockResolvedValue(m);
  api.getProfile.mockResolvedValue({ merchant: m, profile: p });
  api.updateProfile.mockImplementation(async (body) => ({
    merchant: { ...m, ...(body as Partial<Merchant>) },
    profile: body as Record<string, unknown>,
  }));
}

async function openSection(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('tab', { name }));
}

function lastPayload() {
  const calls = api.updateProfile.mock.calls;
  return calls[calls.length - 1][0] as Record<string, unknown>;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.checkMerchantSlug.mockResolvedValue({ available: true });
});

describe('MerchantProfileTab — existing merchant', () => {
  it('shows a loading state, then the overview with status, plan and identity', async () => {
    readyApi();
    render(<MerchantProfileTab />);
    expect(screen.getByText(/loading profile settings/i)).toBeInTheDocument();

    expect(await screen.findByText('Account Active')).toBeInTheDocument();
    expect(screen.getByText('Registration Progress')).toBeInTheDocument();
    expect(screen.getByText('3 Allowed')).toBeInTheDocument();
    expect(screen.getByText('Bullion Dealer')).toBeInTheDocument();
    expect(screen.getByText('Dubai, United Arab Emirates')).toBeInTheDocument();
    expect(screen.getAllByText('owner@acme.test').length).toBeGreaterThan(0);
    expect(screen.getAllByText('https://acme.test').length).toBeGreaterThan(0);
    expect(screen.getByText('TV Display Solution')).toBeInTheDocument();
    expect(screen.getByText('Mobile Application')).toBeInTheDocument();
    expect(screen.queryByText('Website Development')).not.toBeInTheDocument();
    // Overview is read-only: no save button until a form section is open.
    expect(screen.queryByRole('button', { name: /save profile/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Company Profile' })).toBeInTheDocument();
  });

  it('opens the company form from the "Edit Settings" card', async () => {
    const user = userEvent.setup();
    readyApi();
    render(<MerchantProfileTab />);
    await user.click(await screen.findByRole('button', { name: /edit settings/i }));
    expect(screen.getByLabelText(/company name/i)).toHaveValue('Acme Gold');
    expect(screen.getByLabelText(/about us/i)).toHaveValue('Family business');
    expect(screen.getByLabelText(/^email$/i)).toHaveAttribute('readonly');
  });

  it('saves company details through PUT /profile without touching branding', async () => {
    const user = userEvent.setup();
    readyApi();
    render(<MerchantProfileTab />);
    await openSection(user, 'Company');

    const name = screen.getByLabelText(/company name/i);
    await user.clear(name);
    await user.type(name, 'Acme Gold LLC');
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(1));
    const payload = lastPayload();
    expect(payload).toMatchObject({
      companyName: 'Acme Gold LLC',
      slug: 'acme',
      phone: '+971 1',
      whatsapp: '+971 2',
      website: 'https://acme.test',
      address: 'Gold Souk',
      about: 'Family business',
      socialLinks: { instagram: 'https://instagram.com/acme' },
      businessHours: { saturday: '10:00 - 22:00' },
      branches: [{ name: 'Deira', city: 'Dubai' }],
    });
    expect(payload).not.toHaveProperty('branding');
    expect(await screen.findByText('Profile saved successfully.')).toBeInTheDocument();
  });

  it('requires a company name', async () => {
    const user = userEvent.setup();
    readyApi();
    render(<MerchantProfileTab />);
    await openSection(user, 'Company');
    await user.clear(screen.getByLabelText(/company name/i));
    await user.click(screen.getByRole('button', { name: /save profile/i }));
    expect(await screen.findByText('Company name is required.')).toBeInTheDocument();
    expect(api.updateProfile).not.toHaveBeenCalled();
  });

  it('sends branding (merged with defaults) once a color is changed', async () => {
    const user = userEvent.setup();
    readyApi();
    render(<MerchantProfileTab />);
    await openSection(user, 'Branding');
    expect(screen.getByText('Live Preview')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Accent Color'), { target: { value: '#ff0000' } });
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(1));
    expect(lastPayload().branding).toEqual({
      primaryColor: '#111111',
      secondaryColor: '#111827',
      accentColor: '#ff0000',
      fontFamily: 'Inter',
    });
  });

  it('edits social links (including TikTok), business hours and branches', async () => {
    const user = userEvent.setup();
    readyApi();
    render(<MerchantProfileTab />);

    await openSection(user, 'Social Media');
    await user.type(screen.getByLabelText('TikTok'), 'https://tiktok.com/@acme');

    await openSection(user, 'Business Hours');
    await user.type(screen.getByLabelText('Sunday'), 'Closed');

    await openSection(user, 'Branches');
    expect(screen.getByLabelText(/branch name/i)).toHaveValue('Deira');
    await user.click(screen.getByRole('button', { name: /add branch/i }));
    const names = screen.getAllByLabelText(/branch name/i);
    await user.type(names[1], 'Karama');
    await user.click(screen.getByRole('button', { name: /remove branch 1/i }));

    await user.click(screen.getByRole('button', { name: /save profile/i }));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(1));
    const payload = lastPayload();
    expect(payload.socialLinks).toEqual({
      instagram: 'https://instagram.com/acme',
      tiktok: 'https://tiktok.com/@acme',
    });
    expect(payload.businessHours).toEqual({ saturday: '10:00 - 22:00', sunday: 'Closed' });
    expect(payload.branches).toEqual([{ name: 'Karama', city: '', address: '', phone: '' }]);
  });

  it('blocks saving with a reserved slug', async () => {
    const user = userEvent.setup();
    readyApi();
    render(<MerchantProfileTab />);
    await openSection(user, 'Company');
    const slug = screen.getByLabelText(/merchant url namespace/i);
    await user.clear(slug);
    await user.type(slug, 'admin');
    expect(screen.getByText(/reserved system keyword/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save profile/i })).toBeDisabled();
    expect(api.checkMerchantSlug).not.toHaveBeenCalled();
  });

  it('checks a new slug with the backend and shows when it is taken', async () => {
    const user = userEvent.setup();
    readyApi();
    api.checkMerchantSlug.mockResolvedValue({ available: false, message: 'Already taken.' });
    render(<MerchantProfileTab />);
    await openSection(user, 'Company');
    const slug = screen.getByLabelText(/merchant url namespace/i);
    await user.clear(slug);
    await user.type(slug, 'Acme Dubai');
    expect(slug).toHaveValue('acme-dubai');
    expect(await screen.findByText(/already taken/i)).toBeInTheDocument();
    expect(api.checkMerchantSlug).toHaveBeenLastCalledWith('acme-dubai');
    expect(screen.getByRole('button', { name: /save profile/i })).toBeDisabled();
  });

  it('shows the API error when saving fails', async () => {
    const user = userEvent.setup();
    readyApi();
    api.updateProfile.mockRejectedValue(new Error('Failed to update profile'));
    render(<MerchantProfileTab />);
    await openSection(user, 'Company');
    await user.click(screen.getByRole('button', { name: /save profile/i }));
    expect(await screen.findByText('Failed to update profile')).toBeInTheDocument();
  });

  it('falls back to the merchant website/address when the profile has none', async () => {
    const user = userEvent.setup();
    readyApi({ ...merchant, website: 'https://legacy.test', address: 'Old address' }, {});
    render(<MerchantProfileTab />);
    await openSection(user, 'Company');
    expect(screen.getByLabelText(/website/i)).toHaveValue('https://legacy.test');
    expect(screen.getByLabelText(/address/i)).toHaveValue('Old address');
  });

  it('shows pending and suspended banners', async () => {
    readyApi({ ...merchant, status: 'Pending' });
    const { unmount } = render(<MerchantProfileTab />);
    expect(await screen.findByText('Pending Admin Approval')).toBeInTheDocument();
    unmount();

    readyApi({ ...merchant, status: 'Suspended' });
    render(<MerchantProfileTab />);
    expect(await screen.findByText('Account Suspended')).toBeInTheDocument();
  });

  it('shows a load error with a working retry', async () => {
    const user = userEvent.setup();
    api.myMerchant.mockRejectedValueOnce(new Error('Network down'));
    render(<MerchantProfileTab />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Network down');

    readyApi();
    await user.click(within(alert).getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Account Active')).toBeInTheDocument();
  });
});

describe('MerchantProfileTab — registration (no merchant yet)', () => {
  it('walks through the 3-step wizard and registers the merchant', async () => {
    const user = userEvent.setup();
    api.myMerchant.mockResolvedValueOnce(null);
    api.registerMerchant.mockResolvedValue(merchant);
    render(<MerchantProfileTab />);

    await user.type(await screen.findByLabelText(/company name/i), 'New Co');
    await user.type(screen.getByLabelText(/merchant url namespace/i), 'new-co');
    await user.clear(screen.getByLabelText('City'));
    await user.type(screen.getByLabelText('City'), 'Sharjah');
    await user.click(screen.getByRole('button', { name: /next: choose services/i }));

    await user.click(screen.getByRole('button', { name: /website development/i }));
    await user.click(screen.getByRole('button', { name: /next: branding/i }));

    // After registering, the component reloads and shows the editor.
    readyApi();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /submit registration/i })).toBeEnabled()
    );
    await user.click(screen.getByRole('button', { name: /submit registration/i }));

    await waitFor(() => expect(api.registerMerchant).toHaveBeenCalledTimes(1));
    expect(api.registerMerchant.mock.calls[0][0]).toMatchObject({
      companyName: 'New Co',
      slug: 'new-co',
      city: 'Sharjah',
      country: 'United Arab Emirates',
      businessType: 'Jewellery Shop',
      services: { tvDisplay: true, mobileApp: false, website: true },
      branding: {
        primaryColor: '#d4a017',
        secondaryColor: '#111827',
        accentColor: '#38bdf8',
        fontFamily: 'Inter',
      },
    });
    expect(await screen.findByText('Account Active')).toBeInTheDocument();
  });

  it('shows the registration error instead of swallowing it', async () => {
    const user = userEvent.setup();
    api.myMerchant.mockResolvedValue(null);
    api.registerMerchant.mockRejectedValue(new Error('companyName and email are required'));
    render(<MerchantProfileTab />);
    await user.type(await screen.findByLabelText(/company name/i), 'New Co');
    await user.click(screen.getByRole('button', { name: /3\s*branding/i }));
    await user.click(screen.getByRole('button', { name: /submit registration/i }));
    expect(await screen.findByText('companyName and email are required')).toBeInTheDocument();
  });

  it('requires a company name before registering', async () => {
    const user = userEvent.setup();
    api.myMerchant.mockResolvedValue(null);
    render(<MerchantProfileTab />);
    await screen.findByLabelText(/company name/i);
    await user.click(screen.getByRole('button', { name: /3\s*branding/i }));
    await user.click(screen.getByRole('button', { name: /submit registration/i }));
    expect(await screen.findByText('Company name is required.')).toBeInTheDocument();
    expect(api.registerMerchant).not.toHaveBeenCalled();
  });
});

describe('/dashboard/merchant-profile page', () => {
  it('renders the shared profile component inside DashboardShell with a page heading', async () => {
    readyApi();
    render(<MerchantProfilePage />);
    const shell = screen.getByTestId('dashboard-shell');
    expect(
      within(shell).getByRole('heading', { level: 1, name: 'Company Profile' })
    ).toBeInTheDocument();
    expect(await within(shell).findByText('Account Active')).toBeInTheDocument();
  });
});
