import { Species } from './types';

export interface CommodityDefinition {
  code: Species;
  name: string;
  localName: string;
  scientificName: string;
  icon: string;
  category: 'CRUSTACEAN' | 'MOLLUSK' | 'FISH' | 'OTHER';
  iceMultiplier: number;
  defaultNotes: string;
  forecastReady: boolean;
}

/**
 * Keep product-specific rules in one place. Add a new Species and definition
 * here once its handling and forecast calibration have been approved.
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
    defaultNotes: 'Check shell integrity and keep cultured oyster clusters clean.',
    forecastReady: true,
  },
};

export const COMMODITY_LIST = Object.values(COMMODITIES);

export function getCommodity(code: string): CommodityDefinition {
  return COMMODITIES[code as Species] || COMMODITIES.BLUE_SWIMMING_CRAB;
}

/** Future products should be added here only after their forecast calibration is approved. */
export const PLANNED_COMMODITIES = [
  { code: 'MILKFISH', name: 'Milkfish', localName: 'Bangus', category: 'FISH' },
  { code: 'SHRIMP', name: 'Shrimp', localName: 'Pasayan', category: 'CRUSTACEAN' },
] as const;