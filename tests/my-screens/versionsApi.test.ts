import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/client', () => ({
  fetchWithAuth: vi.fn(),
}));

import { fetchWithAuth } from '@/lib/api/client';
import { marketplaceApi } from '@/lib/api/marketplace';
import { escapeHtml, publishErrorMessage } from '@/app/dashboard/screen-builder/my-screens/utils';

const fetchMock = vi.mocked(fetchWithAuth);

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
});

describe('marketplaceApi version history', () => {
  it('layoutVersions GETs the versions endpoint and returns data', async () => {
    const data = [
      { version: 2, createdAt: '2026-12-01T00:00:00Z', name: 'A', screenSlug: 'a', theme: 'x' },
    ];
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data }));

    await expect(marketplaceApi.layoutVersions('lay-1')).resolves.toEqual(data);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://backend.test/api/marketplace/layouts/lay-1/versions');
    expect(init?.method).toBeUndefined();
  });

  it('restoreLayoutVersion POSTs to the restore endpoint and returns the layout', async () => {
    const layout = { layoutId: 'lay-1', name: 'A', status: 'published' };
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: layout }));

    await expect(marketplaceApi.restoreLayoutVersion('lay-1', 3)).resolves.toEqual(layout);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://backend.test/api/marketplace/layouts/lay-1/versions/3/restore');
    expect(init?.method).toBe('POST');
  });

  it('surfaces the server message on 404 / 409', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(404, { success: false, message: 'Version not found' })
    );
    await expect(marketplaceApi.restoreLayoutVersion('lay-1', 9)).rejects.toThrow(
      'Version not found'
    );

    fetchMock.mockResolvedValueOnce(jsonResponse(409, { success: false, message: 'Slug taken' }));
    await expect(marketplaceApi.restoreLayoutVersion('lay-1', 1)).rejects.toThrow('Slug taken');
  });

  it('encodes the layout id in the path', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: [] }));
    await marketplaceApi.layoutVersions('a/b');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://backend.test/api/marketplace/layouts/a%2Fb/versions'
    );
  });
});

describe('my-screens utils', () => {
  it('escapeHtml escapes markup characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'
    );
  });

  it('publishErrorMessage maps known backend errors to clear messages', () => {
    expect(publishErrorMessage(new Error('Merchant must be Active before going live'))).toMatch(
      /account is not active/i
    );
    expect(publishErrorMessage(new Error('Register merchant first'))).toMatch(/registration/i);
    expect(publishErrorMessage(new Error('Other'))).toBe('Other');
    expect(publishErrorMessage(undefined)).toMatch(/failed to publish/i);
  });
});
