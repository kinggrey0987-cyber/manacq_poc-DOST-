import { Species } from './types';

export interface CommodityDefinition {
  code: Species;
  name: string;
  localName: string;
  scientificName: string;
  icon: string;
  category: 'CRUSTACEAN' | 'MOLLUSK' | 'FISH' | 'OTHER';
  iceMultiplier: number;
  forecastWeights?: {
    alpha: number;
    beta: number;
    gamma: number;
  };
  defaultNotes: string;
  forecastReady: boolean;
}

/**
 * Keep product-specific handling settings and forecast availability in one place.
 */
export const COMMODITIES: Record<Species, CommodityDefinition> = {
  BLUE_SWIMMING_CRAB: {
    code: 'BLUE_SWIMMING_CRAB',
    name: 'Blue Swimming Crab',
    localName: 'Kasag',
    scientificName: 'Portunus pelagicus',
    icon: '🦀',
    category: 'CRUSTACEAN',
    iceMultiplier: 1.5,
    forecastWeights: { alpha: 1.0, beta: 1.05, gamma: 1.0 },
    defaultNotes: 'Inspect shell firmness and claws; chill immediately after landing.',
    forecastReady: true,
  },
  OYSTER: {
    code: 'OYSTER',
    name: 'Oyster',
    localName: 'Talaba',
    scientificName: 'Crassostrea iredalei',
    icon: '🦪',
    category: 'MOLLUSK',
    iceMultiplier: 1.0,
    forecastWeights: { alpha: 1.0, beta: 0.92, gamma: 1.0 },
    defaultNotes: 'Check shell integrity and keep cultured oyster clusters clean.',
    forecastReady: true,
  },
  MILKFISH: {
    code: 'MILKFISH',
    name: 'Milkfish',
    localName: 'Bangus',
    scientificName: 'Chanos chanos',
    icon: '🐟',
    category: 'FISH',
    iceMultiplier: 1.0,
    defaultNotes: "Record the landing condition and follow the receiving plant's handling procedure.",
    forecastReady: false,
  },
  TILAPIA: {
    code: 'TILAPIA',
    name: 'Tilapia',
    localName: 'Tilapia',
    scientificName: 'Oreochromis spp.',
    icon: '🐟',
    category: 'FISH',
    iceMultiplier: 1.0,
    defaultNotes: "Record the landing condition and follow the receiving plant's handling procedure.",
    forecastReady: false,
  },
  SHRIMP: {
    code: 'SHRIMP',
    name: 'Shrimp / Prawn',
    localName: 'Pasayan',
    scientificName: 'Penaeus spp.',
    icon: '🦐',
    category: 'CRUSTACEAN',
    iceMultiplier: 1.0,
    defaultNotes: "Record the landing condition and follow the receiving plant's handling procedure.",
    forecastReady: false,
  },
};

export const COMMODITY_LIST = Object.values(COMMODITIES);
export const FORECAST_COMMODITIES = COMMODITY_LIST.filter((commodity) => commodity.forecastReady);

export function getCommodity(code: string): CommodityDefinition {
  const commodity = COMMODITIES[code as Species];
  if (!commodity || commodity.code !== code) throw new Error(`Unknown commodity code: ${code}`);
  return commodity;
}
