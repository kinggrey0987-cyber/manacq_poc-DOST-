export type UserRole = 'COOPERATIVE_OFFICER' | 'MSME_OPERATOR' | 'BFAR_ANALYST';

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  municipality: Municipality | null;
  cooperativeId: string | null;
  cooperative?: CooperativeItem | null;
  msmeId: string | null;
  msme?: ProcessingMsmeItem | null;
}

export type Species = 'BLUE_SWIMMING_CRAB' | 'OYSTER' | 'MILKFISH' | 'TILAPIA' | 'SHRIMP';

export type QualityGrade = 'GRADE_A' | 'GRADE_B';

export type BatchStatus = 'LANDED' | 'PRE_CHILLED' | 'IN_TRANSIT' | 'RECEIVED';

export type Municipality =
  | 'E.B. Magalona'
  | 'Silay City'
  | 'Victorias City'
  | 'Cadiz City';

export interface CooperativeItem {
  id: string;
  code: string;
  name: string;
  municipality: Municipality;
  landingDock: string;
  contactPhone: string;
}

export interface ProcessingMsmeItem {
  id: string;
  code: string;
  name: string;
  municipality: Municipality;
  facilityType: string;
  contactPhone: string;
  contactEmail?: string | null;
}

export interface CatchBatchItem {
  id: string;
  batchCode: string;
  species: Species;
  weightKg: number;
  grade: QualityGrade;
  boatId: string;
  cooperativeId: string;
  cooperative?: CooperativeItem;
  msmeId: string;
  msme?: ProcessingMsmeItem;
  dockMunicipality: Municipality;
  status: BatchStatus;
  iceSlurryKg: number;
  coldBoxes: number;
  loggedAt: string;
  syncedFromOffline: boolean;
  loggedByUserId?: string | null;
  ownerUserId?: string;
  temperatureC?: number | null;
  notes?: string | null;
  harvestDate: string;
  createdAt: string;
  updatedAt: string;
  traceLogs?: TraceLogItem[];
  isOffline?: boolean;
}

export interface TraceLogItem {
  id: string;
  catchBatchId: string;
  stage: BatchStatus;
  actor: string;
  location: string;
  temperatureC: number;
  iceCondition: string;
  remarks: string;
  spoiledKg?: number | null;
  spoilageReason?: string | null;
  timestamp: string;
}

export interface EnvironmentalData {
  id?: string;
  date: string;
  municipality: Municipality;
  tideType: string; // 'Spring Tide' | 'Moderate Tide' | 'Neap Tide'
  tideIndex: number; // 1.22, 1.00, 0.85
  lunarPhase: string; // 'New Moon' | 'Full Moon' | 'First Quarter' | 'Last Quarter'
  lunarCoeff: number; // 1.18, 0.95
  weatherStatus: string; // 'Calm/Fair' | 'Moderate Amihan' | 'Gale Warning'
  weatherCoeff: number; // 1.05, 0.80, 0.00
  isGaleWarning: boolean;
}

export interface ForecastResult {
  date: string;
  municipality: Municipality;
  species: Species;
  wmaCatch: number;
  tideIndex: number;
  tideType: string;
  lunarCoeff: number;
  lunarPhase: string;
  weatherCoeff: number;
  weatherStatus: string;
  isGaleWarning: boolean;
  alpha: number;
  beta: number;
  gamma: number;
  demoOnlyProfile: boolean;
  predictedYieldKg: number;
  actualYieldKg?: number;
  requiredIceSlurryKg: number;
  coldBoxes50LNeeded: number;
  dispatchAlertTriggered: boolean;
  notes: string;
}

export interface SmsLogItem {
  id: string;
  recipientName: string;
  recipientPhone: string;
  role: string;
  language: 'EN' | 'HIL';
  messageBody: string;
  batchCode?: string | null;
  sentAt: string;
}

export interface MunicipalSummary {
  municipality: Municipality;
  totalCrabsKg: number;
  totalOystersKg: number;
  totalVolumeKg: number;
  gradeAPercentage: number;
  avgTempC: number;
  estimatedValuePhp: number;
  spoilageInformalKg: number;
  spoilageAquaTraceKg: number;
  economicSavingsPhp: number;
}
