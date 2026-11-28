import { UserRole } from './types';

export interface DemoAccountInfo {
  username: string;
  fullName: string;
  role: UserRole;
  roleLabel: string;
  scopeLabel: string;
  badgeColor: string;
}

export const DEMO_ACCOUNTS: DemoAccountInfo[] = [
  {
    username: 'coop.magalona',
    fullName: 'Ramil Alingasa',
    role: 'COOPERATIVE_OFFICER',
    roleLabel: 'Cooperative Officer',
    scopeLabel: 'E.B. Magalona Coastal Fisherfolk Assoc.',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    username: 'coop.cadiz',
    fullName: 'Rommel Cabiles',
    role: 'COOPERATIVE_OFFICER',
    roleLabel: 'Cooperative Officer',
    scopeLabel: 'Cadiz Reef Artisanal Coop',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    username: 'coop.silay',
    fullName: 'Vicente Golez',
    role: 'COOPERATIVE_OFFICER',
    roleLabel: 'Cooperative Officer',
    scopeLabel: 'Silay Bay Crabbers Coop',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    username: 'coop.victorias',
    fullName: 'Joselito Malihan',
    role: 'COOPERATIVE_OFFICER',
    roleLabel: 'Cooperative Officer',
    scopeLabel: 'Victorias Oyster & Marine Producers',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    username: 'msme.negroscrab',
    fullName: 'Engr. Roberto Gaston',
    role: 'MSME_OPERATOR',
    roleLabel: 'MSME Plant Operator',
    scopeLabel: 'Negros Blue Crab Exports Inc. (E.B. Magalona)',
    badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  {
    username: 'msme.cadiz',
    fullName: 'Elena Villanueva',
    role: 'MSME_OPERATOR',
    roleLabel: 'MSME Plant Operator',
    scopeLabel: 'Cadiz Fresh-Chill Processors (Cadiz City)',
    badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  {
    username: 'msme.victorias',
    fullName: 'Marco Benedicto',
    role: 'MSME_OPERATOR',
    roleLabel: 'MSME Plant Operator',
    scopeLabel: 'Victorias Marine Cannery (Victorias City)',
    badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  {
    username: 'msme.silay',
    fullName: 'Carla Locsin',
    role: 'MSME_OPERATOR',
    roleLabel: 'MSME Plant Operator',
    scopeLabel: 'Silay Cold-Chain Seafoods (Silay City)',
    badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  {
    username: 'bfar.region6',
    fullName: 'Dir. Remia Aparri',
    role: 'BFAR_ANALYST',
    roleLabel: 'BFAR / MAO Regulator',
    scopeLabel: 'BFAR Region VI (All 4 Municipalities + Weather Control)',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
  },
];

export const DEMO_DEFAULT_PASSWORD = 'AquaTrace2026!';
