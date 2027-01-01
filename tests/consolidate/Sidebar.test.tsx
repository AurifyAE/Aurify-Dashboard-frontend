import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  user: null as null | { role: string; companyName: string; email: string },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: authState.user, logout: vi.fn(), isLoggingOut: false }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/news-management',
}));

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={src} />,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import Sidebar from '@/components/dashboard/Sidebar';

const appDir = path.resolve(__dirname, '../../app');

/** True when an App Router page exists for the given path (ignores query strings). */
function routeExists(href: string) {
  const pathname = href.split('?')[0];
  const dir = path.join(appDir, ...pathname.split('/').filter(Boolean));
  return fs.existsSync(path.join(dir, 'page.tsx'));
}

function navHrefs() {
  return screen.getAllByRole('link').map((a) => a.getAttribute('href') || '');
}

beforeEach(() => {
  authState.user = null;
});

describe('Sidebar navigation', () => {
  it('gives merchants exactly one entry for News Management and one for Profile', () => {
    authState.user = { role: 'user', companyName: 'Acme Gold', email: 'a@acme.test' };
    render(<Sidebar />);

    const news = screen.getAllByRole('link', { name: /news management/i });
    expect(news).toHaveLength(1);
    expect(news[0]).toHaveAttribute('href', '/dashboard/news-management');

    const profile = screen.getAllByRole('link', { name: /^profile$/i });
    expect(profile).toHaveLength(1);
    expect(profile[0]).toHaveAttribute('href', '/dashboard/merchant-profile');

    const hrefs = navHrefs();
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('highlights the current page', () => {
    authState.user = { role: 'user', companyName: 'Acme Gold', email: 'a@acme.test' };
    render(<Sidebar />);
    expect(screen.getByRole('link', { name: /news management/i })).toHaveClass('active');
    expect(screen.getByRole('link', { name: /^profile$/i })).not.toHaveClass('active');
  });

  it.each(['user', 'admin', 'super_admin'])('has no broken links for the %s role', (role) => {
    authState.user = { role, companyName: 'Acme Gold', email: 'a@acme.test' };
    render(<Sidebar />);
    const hrefs = navHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(routeExists(href), `${href} has no page.tsx`).toBe(true);
    }
  });

  it('hides merchant-only pages from admins', () => {
    authState.user = { role: 'admin', companyName: 'Aurify', email: 'admin@aurify.test' };
    render(<Sidebar />);
    expect(screen.queryByRole('link', { name: /news management/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /client management/i })).toBeInTheDocument();
  });
});
