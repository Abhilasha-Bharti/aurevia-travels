import type { RegionTypeValue } from '@aurevia/shared-types';

export interface CountryReferenceSeed {
  name: string;
  code: string;
  alpha3Code: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
}

export interface RegionReferenceSeed {
  name: string;
  slug: string;
  code: string;
  aliasCodes?: readonly string[];
  type: RegionTypeValue;
  sortOrder: number;
  isActive: boolean;
  description: string;
}

/**
 * Normalize geographic entity names so records created with punctuation variants
 * (e.g. "Jammu & Kashmir" vs "Jammu and Kashmir") match reliably without duplication.
 */
export function normalizeGeographyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const INDIA_COUNTRY_REFERENCE: CountryReferenceSeed = {
  name: 'India',
  code: 'IN',
  alpha3Code: 'IND',
  slug: 'india',
  sortOrder: 1,
  isActive: true,
};

/**
 * Complete authoritative India administrative reference dataset:
 * 28 States + 8 Union Territories (36 total) using verified ISO 3166-2:IN codes.
 */
export const INDIA_REGIONS_REFERENCE: readonly RegionReferenceSeed[] = [
  // ─── 28 States ─────────────────────────────────────────────
  {
    name: 'Andhra Pradesh',
    slug: 'andhra-pradesh',
    code: 'IN-AP',
    type: 'STATE',
    sortOrder: 1,
    isActive: true,
    description: 'Coastal state along southeastern India known for Visakhapatnam beaches, Tirupati, and Araku Valley.',
  },
  {
    name: 'Arunachal Pradesh',
    slug: 'arunachal-pradesh',
    code: 'IN-AR',
    type: 'STATE',
    sortOrder: 2,
    isActive: true,
    description: 'Northeastern Himalayan state celebrated for Tawang Monastery, Ziro Valley, and alpine passes.',
  },
  {
    name: 'Assam',
    slug: 'assam',
    code: 'IN-AS',
    type: 'STATE',
    sortOrder: 3,
    isActive: true,
    description: 'Brahmaputra valley state famed for Kaziranga wildlife sanctuaries, tea estates, and Majuli.',
  },
  {
    name: 'Bihar',
    slug: 'bihar',
    code: 'IN-BR',
    type: 'STATE',
    sortOrder: 4,
    isActive: true,
    description: 'Historic Gangetic plain heartland encompassing Bodh Gaya, Nalanda, and Rajgir.',
  },
  {
    name: 'Chhattisgarh',
    slug: 'chhattisgarh',
    code: 'IN-CT',
    type: 'STATE',
    sortOrder: 5,
    isActive: true,
    description: 'Central Indian forest and waterfall region home to Chitrakote Falls and Bastar heritage.',
  },
  {
    name: 'Goa',
    slug: 'goa',
    code: 'IN-GA',
    type: 'STATE',
    sortOrder: 6,
    isActive: true,
    description: 'Arabian Sea coastal haven renowned for sandy shores, Portuguese heritage, and spice plantations.',
  },
  {
    name: 'Gujarat',
    slug: 'gujarat',
    code: 'IN-GJ',
    type: 'STATE',
    sortOrder: 7,
    isActive: true,
    description: 'Western cultural crossroads featuring the Rann of Kutch, Gir National Park, and Dwarka.',
  },
  {
    name: 'Haryana',
    slug: 'haryana',
    code: 'IN-HR',
    type: 'STATE',
    sortOrder: 8,
    isActive: true,
    description: 'Northern state bordering Delhi encompassing Kurukshetra, Morni Hills, and Sultanpur bird sanctuary.',
  },
  {
    name: 'Himachal Pradesh',
    slug: 'himachal-pradesh',
    code: 'IN-HP',
    type: 'STATE',
    sortOrder: 9,
    isActive: true,
    description: 'Western Himalayan retreats featuring Shimla, Manali, Spiti Valley, and Dharamshala.',
  },
  {
    name: 'Jharkhand',
    slug: 'jharkhand',
    code: 'IN-JH',
    type: 'STATE',
    sortOrder: 10,
    isActive: true,
    description: 'Forested Chota Nagpur plateau celebrated for Netarhat hills, Betla reserves, and waterfalls.',
  },
  {
    name: 'Karnataka',
    slug: 'karnataka',
    code: 'IN-KA',
    type: 'STATE',
    sortOrder: 11,
    isActive: true,
    description: 'Southern blend of royal heritage, coffee estates in Coorg, Hampi ruins, and coastal Gokarna.',
  },
  {
    name: 'Kerala',
    slug: 'kerala',
    code: 'IN-KL',
    type: 'STATE',
    sortOrder: 12,
    isActive: true,
    description: 'Malabar Coast sanctuary of tranquil backwaters, Munnar tea hills, and Ayurveda.',
  },
  {
    name: 'Madhya Pradesh',
    slug: 'madhya-pradesh',
    code: 'IN-MP',
    type: 'STATE',
    sortOrder: 13,
    isActive: true,
    description: 'Heart of India known for Khajuraho temples, Bandhavgarh and Kanha tiger reserves.',
  },
  {
    name: 'Maharashtra',
    slug: 'maharashtra',
    code: 'IN-MH',
    type: 'STATE',
    sortOrder: 14,
    isActive: true,
    description: 'Deccan and Konkan coast destination hub spanning Mumbai, Ajanta-Ellora, and Sahyadri hill stations.',
  },
  {
    name: 'Manipur',
    slug: 'manipur',
    code: 'IN-MN',
    type: 'STATE',
    sortOrder: 15,
    isActive: true,
    description: 'Jewel of Northeast India renowned for Loktak Lake and floating phumdis.',
  },
  {
    name: 'Meghalaya',
    slug: 'meghalaya',
    code: 'IN-ML',
    type: 'STATE',
    sortOrder: 16,
    isActive: true,
    description: 'Abode of Clouds featuring Shillong, Cherrapunji, and living root bridges.',
  },
  {
    name: 'Mizoram',
    slug: 'mizoram',
    code: 'IN-MZ',
    type: 'STATE',
    sortOrder: 17,
    isActive: true,
    description: 'Lush rolling hills of Aizawl, Champhai vineyards, and bamboo valleys.',
  },
  {
    name: 'Nagaland',
    slug: 'nagaland',
    code: 'IN-NL',
    type: 'STATE',
    sortOrder: 18,
    isActive: true,
    description: 'Mountainous Naga heritage land famed for Dzukou Valley, Kohima, and Hornbill traditions.',
  },
  {
    name: 'Odisha',
    slug: 'odisha',
    code: 'IN-OD',
    aliasCodes: ['IN-OR'],
    type: 'STATE',
    sortOrder: 19,
    isActive: true,
    description: 'Eastern coastal land of Konark Sun Temple, Puri beaches, and Chilika Lake.',
  },
  {
    name: 'Punjab',
    slug: 'punjab',
    code: 'IN-PB',
    type: 'STATE',
    sortOrder: 20,
    isActive: true,
    description: 'Five-rivers heartland anchored by Amritsar’s Golden Temple and rural hospitality.',
  },
  {
    name: 'Rajasthan',
    slug: 'rajasthan',
    code: 'IN-RJ',
    type: 'STATE',
    sortOrder: 21,
    isActive: true,
    description: 'Land of royal palaces, Thar desert dunes, Jaipur forts, and Udaipur lakes.',
  },
  {
    name: 'Sikkim',
    slug: 'sikkim',
    code: 'IN-SK',
    type: 'STATE',
    sortOrder: 22,
    isActive: true,
    description: 'Eastern Himalayan kingdom of Kanchenjunga vistas, Gangtok monasteries, and alpine lakes.',
  },
  {
    name: 'Tamil Nadu',
    slug: 'tamil-nadu',
    code: 'IN-TN',
    type: 'STATE',
    sortOrder: 23,
    isActive: true,
    description: 'Dravidian temple architecture, Nilgiri hills of Ooty, and French-inspired coastal towns.',
  },
  {
    name: 'Telangana',
    slug: 'telangana',
    code: 'IN-TG',
    aliasCodes: ['IN-TS'],
    type: 'STATE',
    sortOrder: 24,
    isActive: true,
    description: 'Deccan plateau hub uniting Hyderabad’s Golconda heritage with Warangal crafts.',
  },
  {
    name: 'Tripura',
    slug: 'tripura',
    code: 'IN-TR',
    type: 'STATE',
    sortOrder: 25,
    isActive: true,
    description: 'Northeastern cultural state featuring Neermahal water palace and Unakoti rock carvings.',
  },
  {
    name: 'Uttar Pradesh',
    slug: 'uttar-pradesh',
    code: 'IN-UP',
    type: 'STATE',
    sortOrder: 26,
    isActive: true,
    description: 'Historic cultural corridor uniting Agra’s Taj Mahal, Varanasi ghats, and Lucknow heritage.',
  },
  {
    name: 'Uttarakhand',
    slug: 'uttarakhand',
    code: 'IN-UT',
    aliasCodes: ['IN-UK'],
    type: 'STATE',
    sortOrder: 27,
    isActive: true,
    description: 'Himalayan sanctuary home to Auli ski slopes, Rishikesh, Nainital, and Jim Corbett reserves.',
  },
  {
    name: 'West Bengal',
    slug: 'west-bengal',
    code: 'IN-WB',
    type: 'STATE',
    sortOrder: 28,
    isActive: true,
    description: 'From Darjeeling Himalayan tea gardens and Kolkata culture to Sundarbans mangroves.',
  },

  // ─── 8 Union Territories ───────────────────────────────────
  {
    name: 'Andaman and Nicobar Islands',
    slug: 'andaman-and-nicobar-islands',
    code: 'IN-AN',
    type: 'UNION_TERRITORY',
    sortOrder: 29,
    isActive: true,
    description: 'Bay of Bengal archipelago renowned for Havelock turquoise reefs and tropical forests.',
  },
  {
    name: 'Chandigarh',
    slug: 'chandigarh',
    code: 'IN-CH',
    type: 'UNION_TERRITORY',
    sortOrder: 30,
    isActive: true,
    description: 'Modernist architectural union territory and gateway to the Shivalik foothills.',
  },
  {
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    slug: 'dadra-and-nagar-haveli-and-daman-and-diu',
    code: 'IN-DH',
    aliasCodes: ['IN-DD', 'IN-DN'],
    type: 'UNION_TERRITORY',
    sortOrder: 31,
    isActive: true,
    description: 'Western coastal union territory linking Diu Island forts, beaches, and lush Silvassa valleys.',
  },
  {
    name: 'Delhi',
    slug: 'delhi',
    code: 'IN-DL',
    type: 'UNION_TERRITORY',
    sortOrder: 32,
    isActive: true,
    description: 'National Capital Territory blending Mughal monuments, Lutyens boulevards, and culinary culture.',
  },
  {
    name: 'Jammu and Kashmir',
    slug: 'jammu-and-kashmir',
    code: 'IN-JK',
    type: 'UNION_TERRITORY',
    sortOrder: 33,
    isActive: true,
    description: 'Paradise on Earth — saffron valleys, Srinagar houseboats, Gulmarg slopes, and alpine lakes.',
  },
  {
    name: 'Ladakh',
    slug: 'ladakh',
    code: 'IN-LA',
    type: 'UNION_TERRITORY',
    sortOrder: 34,
    isActive: true,
    description: 'The Land of High Passes — high-altitude lakes, monasteries, and dramatic trans-Himalayan terrain.',
  },
  {
    name: 'Lakshadweep',
    slug: 'lakshadweep',
    code: 'IN-LD',
    type: 'UNION_TERRITORY',
    sortOrder: 35,
    isActive: true,
    description: 'Coral atoll archipelago in the Arabian Sea celebrated for pristine lagoons and marine diving.',
  },
  {
    name: 'Puducherry',
    slug: 'puducherry',
    code: 'IN-PY',
    type: 'UNION_TERRITORY',
    sortOrder: 36,
    isActive: true,
    description: 'Coastal Franco-Tamil enclave known for heritage boulevards, Auroville, and serene promenades.',
  },
] as const;
