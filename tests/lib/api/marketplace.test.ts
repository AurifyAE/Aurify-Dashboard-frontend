import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/auth/auth', () => ({ apiRefreshToken: vi.fn() }));
vi.mock('@/services/auth/logoutManager', () => ({
  LogoutManager: { executeLogout: vi.fn() },
}));

import { fetchLiveScreen, marketplaceApi } from '@/lib/api/marketplace';
import { apiRefreshToken } from '@/services/auth/auth';
import { LogoutManager } from '@/services/auth/logoutManager';
import { TOKEN_KEY } from '@/lib/storage';

const BASE = 'http://backend.test/api/marketplace';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function lastCall() {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: String(url), init: init ?? {} };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('marketplaceApi', () => {
  it('lists layouts and unwraps the `data` envelope', async () => {
    const layouts = [{ layoutId: 'l1', name: 'Main', status: 'draft' }];
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, data: layouts }));

    await expect(marketplaceApi.layouts()).resolves.toEqual(layouts);

    const { url, init } = lastCall();
    expect(url).toBe(`${BASE}/layouts`);
    expect(init.cache).toBe('no-store');
    expect(init.credentials).toBe('include');
    expect(init.method).toBeUndefined();
  });

  it('sends the stored bearer token and JSON content type', async () => {
    localStorage.setItem(TOKEN_KEY, 'tok-123');
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: null }));

    await marketplaceApi.myMerchant();

    const headers = lastCall().init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-123');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('omits Authorization when the user has no token', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: [] }));

    await marketplaceApi.themes();

    const headers = lastCall().init.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('saves a layout with PUT and a JSON body', async () => {
    const body = { layoutId: 'l1', name: 'Lobby', screenSlug: 'lobby' };
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { ...body, status: 'draft' } }));

    const saved = await marketplaceApi.saveLayout(body);

    expect(saved).toMatchObject({ layoutId: 'l1', status: 'draft' });
    const { url, init } = lastCall();
    expect(url).toBe(`${BASE}/layouts`);
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual(body);
  });

  it('publishes a layout with POST to its publish endpoint', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: { liveUrl: 'https://screen.test/acme/lobby', screen: {} } })
    );

    const result = await marketplaceApi.publishLayout('l1', { screenSlug: 'lobby' });

    expect(result.liveUrl).toBe('https://screen.test/acme/lobby');
    const { url, init } = lastCall();
    expect(url).toBe(`${BASE}/layouts/l1/publish`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ screenSlug: 'lobby' });
  });

  it('deletes a layout with DELETE', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true }));

    await marketplaceApi.deleteLayout('l1');

    const { url, init } = lastCall();
    expect(url).toBe(`${BASE}/layouts/l1`);
    expect(init.method).toBe('DELETE');
  });

  it('creates a commodity with POST and updates one with PATCH', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: {} }));

    await marketplaceApi.saveCommodity({ name: 'Gold' });
    expect(lastCall().url).toBe(`${BASE}/merchant-commodities`);
    expect(lastCall().init.method).toBe('POST');

    fetchMock.mockResolvedValue(jsonResponse({ data: {} }));
    await marketplaceApi.saveCommodity({ name: 'Gold' }, 'c1');
    expect(lastCall().url).toBe(`${BASE}/merchant-commodities/c1`);
    expect(lastCall().init.method).toBe('PATCH');
  });

  it('URL-encodes slugs when checking screen slug availability', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { available: true } }));

    await marketplaceApi.checkScreenSlug('my screen&x', 'layout/1');

    expect(lastCall().url).toBe(
      `${BASE}/screens/check-slug?slug=my%20screen%26x&excludeLayoutId=layout%2F1`
    );
  });

  it('leaves out excludeLayoutId when not given', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { available: false } }));

    await marketplaceApi.checkScreenSlug('lobby');

    expect(lastCall().url).toBe(`${BASE}/screens/check-slug?slug=lobby`);
  });

  it('surfaces the backend error message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, message: 'Screen slug already in use' }, 409)
    );

    await expect(marketplaceApi.saveLayout({})).rejects.toThrow('Screen slug already in use');
  });

  it('falls back to a status-based message when the error has no message', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 500));

    await expect(marketplaceApi.layouts()).rejects.toThrow('Request failed (500)');
  });

  it('explains that the backend is unavailable on a non-JSON 404', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Not Found</html>', {
        status: 404,
        headers: { 'content-type': 'text/html' },
      })
    );

    await expect(marketplaceApi.layouts()).rejects.toThrow(/Marketplace API is unavailable/);
  });

  it('refreshes the token once on 401 and retries the request', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired');
    vi.mocked(apiRefreshToken).mockResolvedValueOnce('fresh');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ message: 'jwt expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ data: [{ layoutId: 'l1' }] }));

    await expect(marketplaceApi.layouts()).resolves.toEqual([{ layoutId: 'l1' }]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const headers = lastCall().init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer fresh');
    expect(LogoutManager.executeLogout).not.toHaveBeenCalled();
  });

  it('logs the user out and throws when the token cannot be refreshed', async () => {
    vi.mocked(apiRefreshToken).mockResolvedValueOnce(null);
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'Unauthorized' }, 401));

    await expect(marketplaceApi.layouts()).rejects.toThrow('Unauthorized');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(LogoutManager.executeLogout).toHaveBeenCalledWith({
      redirectUrl: '/login?alert=session',
    });
  });
});

describe('fetchLiveScreen', () => {
  it('loads the public live screen without auth headers', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { layout: { name: 'Lobby' } } }));

    await expect(fetchLiveScreen('acme', 'lobby')).resolves.toEqual({
      layout: { name: 'Lobby' },
    });

    const { url, init } = lastCall();
    expect(url).toBe(`${BASE}/live/acme/lobby`);
    expect(init.headers).toBeUndefined();
  });

  it('defaults to the "main" screen', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: {} }));

    await fetchLiveScreen('acme');

    expect(lastCall().url).toBe(`${BASE}/live/acme/main`);
  });

  it('throws an error carrying the HTTP status when the screen is off air', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'Screen not published' }, 404));

    await expect(fetchLiveScreen('acme', 'old')).rejects.toMatchObject({
      message: 'Screen not published',
      status: 404,
    });
  });
});
