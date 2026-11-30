/**
 * The mock server's sample data, listed on the start page for reviewers. Not part of the
 * product: hidden with VITE_SHOW_DEMO_CODES=false.
 */
export const DEMO_TRACKINGS = [
  { code: 'JT-1001', postalCode: '94103', label: 'Label created · very light brand colour' },
  { code: 'JT-1002', postalCode: '94114', label: 'At warehouse · Jitsu default look' },
  { code: 'JT-1003', postalCode: '94110', label: 'Out for delivery · driver not visible yet' },
  { code: 'JT-1004', postalCode: '94107', label: 'Out for delivery · driver visible' },
  { code: 'JT-1005', postalCode: '94122', label: 'Delivered with photo' },
  { code: 'JT-1006', postalCode: '94118', label: 'Failed attempt · 1 reschedule left' },
  { code: 'JT-1007', postalCode: '94123', label: 'Reschedule limit reached' },
  { code: 'JT-1008', postalCode: '94102', label: 'Broken branding (bad colour, missing logo)' },
  { code: 'JT-1009', postalCode: '94117', label: 'Leaves the warehouse ~45 s after server start' },
] as const;
