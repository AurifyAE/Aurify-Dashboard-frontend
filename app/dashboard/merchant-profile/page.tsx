'use client';

import React from 'react';
import DashboardShell from '@/components/dashboard/DashboardShell';
import MerchantProfileTab from '../screen-builder/MerchantProfileTab';

/**
 * /dashboard/merchant-profile — a thin route wrapper. All Merchant Profile behaviour
 * (registration, company details, branding, social links, hours, branches) lives in
 * MerchantProfileTab.
 */
export default function MerchantProfilePage() {
  return (
    <DashboardShell>
      <MerchantProfileTab standalone />
    </DashboardShell>
  );
}
