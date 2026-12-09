import type { OriginLocation } from '../types/mandisetu';

export const MAHARASHTRA_ORIGINS: OriginLocation[] = [
  { id: 'niphad', label: 'Niphad (Nashik)', district: 'Nashik', state: 'Maharashtra', lat: 20.0757, lng: 74.1066 },
  { id: 'lasalgaon_town', label: 'Lasalgaon Town (Nashik)', district: 'Nashik', state: 'Maharashtra', lat: 20.1459, lng: 74.2292 },
  { id: 'pimpalgaon_town', label: 'Pimpalgaon Baswant (Nashik)', district: 'Nashik', state: 'Maharashtra', lat: 20.1656, lng: 73.9873 },
  { id: 'baramati', label: 'Baramati (Pune)', district: 'Pune', state: 'Maharashtra', lat: 18.1517, lng: 74.5777 },
  { id: 'rahata_town', label: 'Rahata / Shirdi (Ahmednagar)', district: 'Ahmednagar', state: 'Maharashtra', lat: 19.7191, lng: 74.4773 },
  { id: 'latur_town', label: 'Latur Taluka (Latur)', district: 'Latur', state: 'Maharashtra', lat: 18.4088, lng: 76.5604 },
  { id: 'akola_town', label: 'Akola Taluka (Akola)', district: 'Akola', state: 'Maharashtra', lat: 20.7002, lng: 77.0082 },
  { id: 'satara_town', label: 'Satara Taluka (Satara)', district: 'Satara', state: 'Maharashtra', lat: 17.6805, lng: 74.0183 },
  { id: 'solapur_town', label: 'Solapur Taluka (Solapur)', district: 'Solapur', state: 'Maharashtra', lat: 17.6599, lng: 75.9064 },
  { id: 'jalgaon_town', label: 'Jalgaon Taluka (Jalgaon)', district: 'Jalgaon', state: 'Maharashtra', lat: 21.0077, lng: 75.5626 },
  { id: 'nagpur_rural', label: 'Nagpur Rural (Nagpur)', district: 'Nagpur', state: 'Maharashtra', lat: 21.1458, lng: 79.0882 },
  { id: 'kolhapur_town', label: 'Kolhapur Taluka (Kolhapur)', district: 'Kolhapur', state: 'Maharashtra', lat: 16.7050, lng: 74.2433 },
  {
    id: 'custom_unlisted',
    label: 'Custom / Unlisted Village (No Coordinates — Flat Transport)',
    district: '',
    state: 'Maharashtra',
    lat: null,
    lng: null,
  },
];

/**
 * Verified approximate coordinates for Maharashtra APMC markets.
 * Any market not in this map returns null distance honestly instead of guessing.
 */
export const KNOWN_MANDI_COORDS: Record<string, { lat: number; lng: number }> = {
  'lasalgaon apmc': { lat: 20.1459, lng: 74.2292 },
  'pimpalgaon baswant': { lat: 20.1656, lng: 73.9873 },
  'pune (gultekdi)': { lat: 18.4926, lng: 73.8677 },
  'rahata apmc': { lat: 19.7191, lng: 74.4773 },
  'shrirampur apmc': { lat: 19.6194, lng: 74.6584 },
  'solapur apmc': { lat: 17.6746, lng: 75.9219 },
  'vashi (mumbai apmc)': { lat: 19.0760, lng: 73.0056 },
  'satara apmc': { lat: 17.6914, lng: 74.0009 },
  'nagpur (kalamna)': { lat: 21.1704, lng: 79.1520 },
  'latur apmc': { lat: 18.3996, lng: 76.5784 },
  'akola apmc': { lat: 20.7110, lng: 77.0124 },
  'jalgaon apmc': { lat: 21.0120, lng: 75.5680 },
  'kolhapur apmc': { lat: 16.7050, lng: 74.2620 },
  'indore krishi upaj': { lat: 22.7196, lng: 75.8577 },
  'ujjain mandi': { lat: 23.1765, lng: 75.7885 },
  'yeshwanthpur apmc': { lat: 13.0285, lng: 77.5409 },
  'rajkot apmc': { lat: 22.3039, lng: 70.8022 },
};

export function findOriginById(originId: string): OriginLocation {
  return MAHARASHTRA_ORIGINS.find((o) => o.id === originId) ?? MAHARASHTRA_ORIGINS[0];
}
