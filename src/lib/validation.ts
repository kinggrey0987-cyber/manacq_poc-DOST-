import { BatchStatus, Municipality, QualityGrade, Species } from './types';
import { COMMODITY_LIST } from './commodities';

export const SPECIES: Species[] = COMMODITY_LIST.map((commodity) => commodity.code);
export const GRADES: QualityGrade[] = ['GRADE_A', 'GRADE_B'];
export const STATUSES: BatchStatus[] = ['LANDED', 'PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED'];
export const MUNICIPALITY_VALUES: Municipality[] = [
  'E.B. Magalona',
  'Silay City',
  'Victorias City',
  'Cadiz City',
];

export function isSpecies(value: unknown): value is Species {
  return typeof value === 'string' && SPECIES.includes(value as Species);
}

export function isQualityGrade(value: unknown): value is QualityGrade {
  return typeof value === 'string' && GRADES.includes(value as QualityGrade);
}

export function isBatchStatus(value: unknown): value is BatchStatus {
  return typeof value === 'string' && STATUSES.includes(value as BatchStatus);
}

export function isMunicipality(value: unknown): value is Municipality {
  return typeof value === 'string' && MUNICIPALITY_VALUES.includes(value as Municipality);
}

export function finiteNumber(value: unknown): number | null {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

export function positiveNumber(value: unknown): number | null {
  const number = finiteNumber(value);
  return number !== null && number > 0 ? number : null;
}

export function validDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseLimit(value: string | null, fallback = 100, max = 500): number | null {
  if (value === null || value.trim() === '') return fallback;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 1 && parsed <= max ? parsed : null;
}

export function text(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= maxLength ? trimmed : null;
}