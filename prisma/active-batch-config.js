const ACTIVE_BATCH_CONFIGS = [
  { status: 'LANDED', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 52.5, grade: 'GRADE_A', boatId: 'F/B Sto. Niño', tempC: 4.8 },
  { status: 'LANDED', coopCode: 'COOP-SLY', msmeCode: 'MSME-SCS', species: 'BLUE_SWIMMING_CRAB', weightKg: 46.0, grade: 'GRADE_A', boatId: 'F/B Silay Pearl', tempC: 4.5 },
  { status: 'LANDED', coopCode: 'COOP-VIC', msmeCode: 'MSME-VMC', species: 'MILKFISH', weightKg: 85.0, grade: 'GRADE_B', boatId: 'F/B Malihao Star', tempC: 6.2 },
  { status: 'PRE_CHILLED', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 64.0, grade: 'GRADE_A', boatId: 'F/B Blue Horizon', tempC: 2.2 },
  { status: 'PRE_CHILLED', coopCode: 'COOP-CDZ', msmeCode: 'MSME-CFP', species: 'TILAPIA', weightKg: 58.0, grade: 'GRADE_A', boatId: 'F/B Cadiz Queen', tempC: 2.1 },
  { status: 'PRE_CHILLED', coopCode: 'COOP-VIC', msmeCode: 'MSME-VMC', species: 'OYSTER', weightKg: 110.0, grade: 'GRADE_A', boatId: 'F/B Sugarlandia Sea', tempC: 2.4 },
  { status: 'IN_TRANSIT', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 78.5, grade: 'GRADE_A', boatId: 'F/B Tomongtong Star', tempC: 2.5 },
  { status: 'IN_TRANSIT', coopCode: 'COOP-SLY', msmeCode: 'MSME-SCS', species: 'BLUE_SWIMMING_CRAB', weightKg: 42.0, grade: 'GRADE_B', boatId: 'F/B Sea Runner', tempC: 2.8 },
  { status: 'IN_TRANSIT', coopCode: 'COOP-CDZ', msmeCode: 'MSME-CFP', species: 'SHRIMP', weightKg: 95.0, grade: 'GRADE_A', boatId: 'F/B Banquerohan Explorer', tempC: 2.3 },
  { status: 'RECEIVED', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 88.0, grade: 'GRADE_A', boatId: 'F/B San Pedro', tempC: 1.8 },
  { status: 'RECEIVED', coopCode: 'COOP-VIC', msmeCode: 'MSME-VMC', species: 'OYSTER', weightKg: 135.0, grade: 'GRADE_A', boatId: 'F/B San Roque IV', tempC: 1.9 },
  { status: 'RECEIVED', coopCode: 'COOP-CDZ', msmeCode: 'MSME-CFP', species: 'BLUE_SWIMMING_CRAB', weightKg: 105.0, grade: 'GRADE_A', boatId: 'F/B Northern Star', tempC: 1.7 },
];

const SEED_ICE_MULTIPLIERS = {
  BLUE_SWIMMING_CRAB: 1.5,
  OYSTER: 1.0,
  MILKFISH: 1.0,
  TILAPIA: 1.0,
  SHRIMP: 1.0,
};

const TRACE_STAGE_TEMPERATURES = {
  LANDED: 4.5,
  PRE_CHILLED: 2.2,
  IN_TRANSIT: 2.5,
  RECEIVED: 1.8,
};

module.exports = { ACTIVE_BATCH_CONFIGS, SEED_ICE_MULTIPLIERS, TRACE_STAGE_TEMPERATURES };
