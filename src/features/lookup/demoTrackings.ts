import type { TrackingStatus } from '../../domain/tracking';
import type { Locale } from '../../i18n/I18nProvider';

/**
 * The mock server's sample data (see mock-server/src/seed.ts), listed on the start page and used
 * for code suggestions so reviewers can jump straight to each scenario. Not part of the
 * product: hidden with VITE_SHOW_DEMO_CODES=false. `status` is the status when the mock starts;
 * live scenarios move on from there.
 */
export interface DemoTracking {
  code: string;
  postalCode: string;
  status: TrackingStatus;
  note: Record<Locale, string>;
}

export const DEMO_TRACKINGS: readonly DemoTracking[] = [
  {
    code: 'JT-1001',
    postalCode: '94103',
    status: 'LABEL_CREATED',
    note: { en: 'Very light brand colour', vi: 'Màu thương hiệu rất sáng' },
  },
  {
    code: 'JT-1002',
    postalCode: '94114',
    status: 'AT_WAREHOUSE',
    note: { en: 'Jitsu default look', vi: 'Giao diện mặc định của Jitsu' },
  },
  {
    code: 'JT-1003',
    postalCode: '94110',
    status: 'OUT_FOR_DELIVERY',
    note: {
      en: 'Navy client brand · driver not visible yet (~20 s)',
      vi: 'Thương hiệu riêng màu xanh navy · chưa thấy tài xế (~20 giây)',
    },
  },
  {
    code: 'JT-1004',
    postalCode: '94107',
    status: 'OUT_FOR_DELIVERY',
    note: { en: 'Driver visible and moving', vi: 'Thấy tài xế đang di chuyển' },
  },
  {
    code: 'JT-1005',
    postalCode: '94122',
    status: 'DELIVERED',
    note: {
      en: 'Orange client brand · proof-of-delivery photo',
      vi: 'Thương hiệu riêng màu cam · có ảnh bằng chứng giao hàng',
    },
  },
  {
    code: 'JT-1006',
    postalCode: '94118',
    status: 'FAILED_ATTEMPT',
    note: { en: '1 reschedule left', vi: 'Còn 1 lần dời lịch' },
  },
  {
    code: 'JT-1007',
    postalCode: '94123',
    status: 'AT_WAREHOUSE',
    note: {
      en: 'Green client brand · reschedule limit reached',
      vi: 'Thương hiệu riêng màu xanh lá · đã hết lượt dời lịch',
    },
  },
  {
    code: 'JT-1008',
    postalCode: '94102',
    status: 'LABEL_CREATED',
    note: {
      en: 'Broken branding (bad colour, missing logo)',
      vi: 'Branding lỗi (màu sai, thiếu logo)',
    },
  },
  {
    code: 'JT-1009',
    postalCode: '94117',
    status: 'AT_WAREHOUSE',
    note: {
      en: 'Goes out for delivery ~45 s after start',
      vi: 'Xuất kho ~45 giây sau khi khởi động',
    },
  },
];
