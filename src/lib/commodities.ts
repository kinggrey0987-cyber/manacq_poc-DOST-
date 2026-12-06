import { Species } from './types';

export interface CommodityDefinition {
  code: Species;
  name: string;
  localName: string;
  scientificName: string;
  icon: string;
  category: 'CRUSTACEAN' | 'MOLLUSK' | 'FISH' | 'OTHER';
  iceMultiplier: number;
  forecastWeights: {
    alpha: number;
    beta: number;
    gamma: number;
  };
  defaultNotes: string;
  forecastReady: boolean;
  demoOnly: boolean;
}

/**
 * Keep product-specific rules in one place. Mark presentation-only entries
 * demoOnly until their handling and forecast settings have been validated.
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
    demoOnly: false,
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
    demoOnly: false,
  },
  MILKFISH: {
    code: 'MILKFISH',
    name: 'Milkfish',
    localName: 'Bangus',
    scientificName: 'Chanos chanos',
    icon: '🐟',
    category: 'FISH',
    iceMultiplier: 1.0,
    forecastWeights: { alpha: 1.0, beta: 1.0, gamma: 1.0 },
    defaultNotes: 'POC DEMO example. Confirm the inspection and handling protocol before operational use.',
    forecastReady: true,
    demoOnly: true,
  },
  TILAPIA: {
    code: 'TILAPIA',
    name: 'Tilapia',
    localName: 'Tilapia',
    scientificName: 'Oreochromis spp.',
    icon: '🐟',
    category: 'FISH',
    iceMultiplier: 1.0,
    forecastWeights: { alpha: 1.0, beta: 1.0, gamma: 1.0 },
    defaultNotes: 'POC DEMO example. Confirm the inspection and handling protocol before operational use.',
    forecastReady: true,
    demoOnly: true,
  },
  SHRIMP: {
    code: 'SHRIMP',
    name: 'Shrimp / Prawn',
    localName: 'Pasayan',
    scientificName: 'Penaeus spp.',
    icon: '🦐',
    category: 'CRUSTACEAN',
    iceMultiplier: 1.0,
    forecastWeights: { alpha: 1.0, beta: 1.0, gamma: 1.0 },
    defaultNotes: 'POC DEMO example. Confirm the inspection and handling protocol before operational use.',
    forecastReady: true,
    demoOnly: true,
  },
};

export const COMMODITY_LIST = Object.values(COMMODITIES);

export function getCommodity(code: string): CommodityDefinition {
  const commodity = COMMODITIES[code as Species];
  if (!commodity || commodity.code !== code) throw new Error(`Unknown commodity code: ${code}`);
  return commodity;
}
