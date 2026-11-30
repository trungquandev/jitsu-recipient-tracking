import { randomUUID } from 'node:crypto';
import type {
  BrandingDto,
  LatLng,
  TrackingDto,
  TrackingEventDto,
  TrackingEventType,
} from '../../src/api/contract.ts';
import { pointAlongRoute } from './route.ts';
import { addDays, calendarDateIn, dayOfWeek, toIso, zonedTimeToUtc } from './time.ts';

/**
 * Mock-only data that a real backend keeps server side and never sends to the browser.
 */
export interface MockRecord {
  tracking: TrackingDto;
  postalCode: string;
  plan: DeliveryPlan | null;
}

/**
 * Timeline for packages the simulator drives. All times are in *simulated* ms since the
 * simulator (re)started, so `MOCK_SPEED` compresses the whole scenario uniformly.
 */
export interface DeliveryPlan {
  /** AT_WAREHOUSE packages: when the package leaves the depot. */
  dispatchAt?: number;
  /** When the driver becomes "nearby" and their position starts being shared. */
  revealAt: number;
  /** When the package is delivered. */
  arriveAt: number;
  /** Simulated ms between two position updates. */
  locationEvery: number;
  route: LatLng[];
  receivedBy: string;
  driver: { first_name: string; vehicle: string };
  lastLocationAt?: number;
}

export interface SeedContext {
  now: number;
  timeZone: string;
  assetBaseUrl: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const SECOND = 1000;

const SF = 'San Francisco, CA';
const OAKLAND = 'Oakland, CA';

/**
 * Sample data. Covers every scenario the exercise asks for, plus a few edge cases that are
 * useful to demo (reschedule limit reached, broken branding, a package that goes out for
 * delivery while the page is open).
 */
export function createSeed(ctx: SeedContext): MockRecord[] {
  const { now, timeZone, assetBaseUrl } = ctx;
  const today = calendarDateIn(now, timeZone);
  const at = (offsetMs: number) => toIso(now + offsetMs);
  const window = (date: string, startHour: number, durationHours = 2) => {
    const start = zonedTimeToUtc(date, startHour, 0, timeZone);
    return {
      eta_start: toIso(start),
      eta_end: toIso(start.getTime() + durationHours * HOUR),
    };
  };
  // Live packages get a window around "now" so the demo reads naturally at any hour.
  const liveWindow = () => {
    const start = Math.floor(now / (30 * MINUTE)) * 30 * MINUTE - 30 * MINUTE;
    return { eta_start: toIso(start), eta_end: toIso(start + 2 * HOUR) };
  };
  const nextDeliveryDays = (fromOffset: number, count: number) => {
    const dates: string[] = [];
    for (let offset = fromOffset; dates.length < count; offset++) {
      const date = addDays(today, offset);
      if (dayOfWeek(date) !== 0) dates.push(date); // no Sunday deliveries
    }
    return dates;
  };
  const asset = (path: string) => `${assetBaseUrl}/assets/${path}`;
  const brand = (slug: string, primary_color: string): BrandingDto => ({
    logo_url: asset(`logos/${slug}.svg`),
    primary_color,
  });

  const danaPlan = livePlan({
    destination: { lat: 37.7605, lng: -122.4009 },
    revealAt: 0,
    arriveAt: 3 * MINUTE,
    driver: { first_name: 'Dana', vehicle: 'Grey Mercedes Sprinter' },
    receivedBy: 'Left at front door',
  });
  const danaStart = pointAlongRoute(danaPlan.route, 0);

  const records: MockRecord[] = [
    {
      postalCode: '94103',
      plan: null,
      tracking: tracking({
        tracking_code: 'JT-1001',
        sender_name: 'Northwind Electronics',
        // Deliberately very light: the UI must still pick readable text for it.
        branding: brand('northwind', '#FFE14D'),
        recipient_first_name: 'Linh',
        address_masked: '7•• Howard St, San Francisco',
        status: 'LABEL_CREATED',
        ...window(addDays(today, 2), 10),
        destination: { lat: 37.7785, lng: -122.4056 },
        events: [
          ev('LABEL_CREATED', at(-5 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        available_dates: nextDeliveryDays(3, 3),
      }),
    },
    {
      postalCode: '94114',
      plan: null,
      tracking: tracking({
        tracking_code: 'JT-1002',
        sender_name: 'Bluebird Books',
        branding: null,
        recipient_first_name: 'Sam',
        address_masked: '4•• Castro St, San Francisco',
        status: 'AT_WAREHOUSE',
        ...window(addDays(today, 1), 14),
        destination: { lat: 37.7609, lng: -122.435 },
        events: [
          ev('AT_WAREHOUSE', at(-2 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-26 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        preferences: {
          instructions: 'Ring the bell twice',
          safe_place: 'PORCH',
          leave_with_neighbor: false,
        },
        available_dates: nextDeliveryDays(2, 4),
      }),
    },
    {
      postalCode: '94110',
      plan: livePlan({
        destination: { lat: 37.7599, lng: -122.4148 },
        revealAt: 20 * SECOND,
        arriveAt: 4 * MINUTE,
        driver: { first_name: 'Minh', vehicle: 'White Ford Transit' },
        receivedBy: 'Hana (recipient)',
      }),
      tracking: tracking({
        tracking_code: 'JT-1003',
        sender_name: 'Atlas Home',
        // Deliberately very dark.
        branding: brand('atlas', '#0B1F3A'),
        recipient_first_name: 'Hana',
        address_masked: '2•• Valencia St, San Francisco',
        status: 'OUT_FOR_DELIVERY',
        ...liveWindow(),
        driver: { first_name: 'Minh', vehicle: 'White Ford Transit', lat: null, lng: null },
        destination: { lat: 37.7599, lng: -122.4148 },
        events: [
          ev('OUT_FOR_DELIVERY', at(-90 * MINUTE), 'Out for delivery', SF),
          ev('AT_WAREHOUSE', at(-14 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-30 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        preferences: {
          instructions: 'Leave by the blue door, please',
          safe_place: 'BACK_DOOR',
          leave_with_neighbor: false,
        },
      }),
    },
    {
      postalCode: '94107',
      plan: { ...danaPlan, lastLocationAt: 0 },
      tracking: tracking({
        tracking_code: 'JT-1004',
        sender_name: 'Pixel Gadgets',
        branding: null,
        recipient_first_name: 'Chris',
        address_masked: '9•• De Haro St, San Francisco',
        status: 'OUT_FOR_DELIVERY',
        ...liveWindow(),
        // Driver already nearby: the position is part of the GET response.
        driver: { first_name: 'Dana', vehicle: 'Grey Mercedes Sprinter', ...danaStart },
        destination: { lat: 37.7605, lng: -122.4009 },
        events: [
          ev('OUT_FOR_DELIVERY', at(-2 * HOUR), 'Out for delivery', SF),
          ev('AT_WAREHOUSE', at(-16 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-40 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
      }),
    },
    {
      postalCode: '94122',
      plan: null,
      tracking: tracking({
        tracking_code: 'JT-1005',
        sender_name: 'Kestrel Outfitters',
        branding: brand('kestrel', '#E4572E'),
        recipient_first_name: 'Alex',
        address_masked: '1•• Irving St, San Francisco',
        status: 'DELIVERED',
        eta_start: at(-3 * HOUR),
        eta_end: at(-1 * HOUR),
        driver: { first_name: 'Jordan', vehicle: 'White Ford Transit', lat: null, lng: null },
        destination: { lat: 37.7641, lng: -122.4689 },
        events: [
          ev('DELIVERED', at(-47 * MINUTE), 'Delivered, handed to the front desk', SF),
          ev('OUT_FOR_DELIVERY', at(-4 * HOUR), 'Out for delivery', SF),
          ev('AT_WAREHOUSE', at(-20 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-44 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        proof_of_delivery: {
          photo_url: asset('pod/JT-1005.svg'),
          received_by: 'Front desk (Alex)',
          delivered_at: at(-47 * MINUTE),
        },
      }),
    },
    {
      postalCode: '94118',
      plan: null,
      tracking: tracking({
        tracking_code: 'JT-1006',
        sender_name: 'Bluebird Books',
        branding: null,
        recipient_first_name: 'Taylor',
        address_masked: '5•• Clement St, San Francisco',
        status: 'FAILED_ATTEMPT',
        eta_start: at(-22 * HOUR),
        eta_end: at(-20 * HOUR),
        driver: null,
        destination: { lat: 37.7827, lng: -122.4646 },
        events: [
          ev(
            'FAILED_ATTEMPT',
            at(-21 * HOUR),
            'Delivery attempted: no one was available to receive the package',
            SF,
          ),
          ev('OUT_FOR_DELIVERY', at(-25 * HOUR), 'Out for delivery', SF),
          ev('RESCHEDULED', at(-50 * HOUR), 'Delivery rescheduled by the recipient', null),
          ev('AT_WAREHOUSE', at(-60 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-72 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        reschedule_count: 1,
        available_dates: nextDeliveryDays(1, 4),
      }),
    },
    {
      postalCode: '94123',
      plan: null,
      tracking: tracking({
        tracking_code: 'JT-1007',
        sender_name: 'Maple & Co.',
        branding: brand('maple', '#2E7D32'),
        recipient_first_name: 'Jamie',
        address_masked: '3•• Chestnut St, San Francisco',
        status: 'AT_WAREHOUSE',
        ...window(addDays(today, 1), 9),
        destination: { lat: 37.8008, lng: -122.4369 },
        events: [
          ev('RESCHEDULED', at(-3 * HOUR), 'Delivery rescheduled by the recipient', null),
          ev('RESCHEDULED', at(-30 * HOUR), 'Delivery rescheduled by the recipient', null),
          ev('AT_WAREHOUSE', at(-50 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-70 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        reschedule_count: 2,
        available_dates: nextDeliveryDays(2, 3),
      }),
    },
    {
      postalCode: '94102',
      plan: null,
      tracking: tracking({
        tracking_code: 'JT-1008',
        sender_name: 'Broken Branding Inc.',
        // Malformed color and a logo that 404s: the page must fall back gracefully.
        branding: {
          logo_url: asset('logos/missing.svg'),
          primary_color: 'red; background: url(https://evil.example/x)',
        },
        recipient_first_name: 'Morgan',
        address_masked: '6•• Hayes St, San Francisco',
        status: 'LABEL_CREATED',
        ...window(addDays(today, 3), 13),
        destination: { lat: 37.7765, lng: -122.4266 },
        events: [
          ev('LABEL_CREATED', at(-1 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        available_dates: nextDeliveryDays(4, 3),
      }),
    },
    {
      postalCode: '94117',
      plan: {
        ...livePlan({
          destination: { lat: 37.7694, lng: -122.4462 },
          revealAt: 75 * SECOND,
          arriveAt: 5 * MINUTE,
          driver: { first_name: 'Quinn', vehicle: 'Blue Ford Transit' },
          receivedBy: 'Left on the porch',
        }),
        dispatchAt: 45 * SECOND,
      },
      tracking: tracking({
        tracking_code: 'JT-1009',
        sender_name: 'Pixel Gadgets',
        branding: null,
        recipient_first_name: 'Riley',
        address_masked: '1•• Haight St, San Francisco',
        status: 'AT_WAREHOUSE',
        ...liveWindow(),
        destination: { lat: 37.7694, lng: -122.4462 },
        events: [
          ev('AT_WAREHOUSE', at(-5 * HOUR), 'Arrived at Jitsu facility', SF),
          ev('LABEL_CREATED', at(-28 * HOUR), 'Shipping label created by the sender', OAKLAND),
        ],
        available_dates: nextDeliveryDays(1, 3),
      }),
    },
  ];

  return records;
}

function tracking(
  input: Omit<
    TrackingDto,
    'driver' | 'preferences' | 'reschedule_count' | 'available_dates' | 'proof_of_delivery'
  > &
    Partial<
      Pick<
        TrackingDto,
        'driver' | 'preferences' | 'reschedule_count' | 'available_dates' | 'proof_of_delivery'
      >
    >,
): TrackingDto {
  return {
    driver: null,
    preferences: { instructions: '', safe_place: 'NONE', leave_with_neighbor: false },
    reschedule_count: 0,
    available_dates: [],
    proof_of_delivery: null,
    ...input,
  };
}

export function ev(
  type: TrackingEventType,
  timestamp: string,
  description: string,
  location: string | null,
): TrackingEventDto {
  return { id: `evt_${randomUUID()}`, type, timestamp, description, location };
}

/** A route that approaches the destination in a few straight "street" segments. */
function livePlan(input: {
  destination: LatLng;
  revealAt: number;
  arriveAt: number;
  driver: { first_name: string; vehicle: string };
  receivedBy: string;
}): DeliveryPlan {
  const { lat, lng } = input.destination;
  const route: LatLng[] = [
    { lat: lat + 0.0135, lng: lng + 0.016 },
    { lat: lat + 0.0135, lng: lng + 0.008 },
    { lat: lat + 0.006, lng: lng + 0.008 },
    { lat: lat + 0.006, lng: lng + 0.002 },
    { lat: lat + 0.0012, lng: lng + 0.002 },
    { lat: lat + 0.0012, lng: lng },
    { lat, lng },
  ];
  return {
    revealAt: input.revealAt,
    arriveAt: input.arriveAt,
    locationEvery: 4 * SECOND,
    route,
    receivedBy: input.receivedBy,
    driver: input.driver,
  };
}
