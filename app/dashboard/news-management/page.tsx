'use client';

import React from 'react';
import DashboardShell from '@/components/dashboard/DashboardShell';
import NewsManagementTab from '../screen-builder/NewsManagementTab';

/**
 * /dashboard/news-management — a thin route wrapper. All News Management behaviour lives
 * in NewsManagementTab so the standalone page, the Screen Builder tab and the embedded
 * editor panel never drift apart.
 */
export default function NewsManagementPage() {
  return (
    <DashboardShell>
      <NewsManagementTab />
    </DashboardShell>
  );
}
