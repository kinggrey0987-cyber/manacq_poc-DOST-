import { BatchStatus } from './types';

const NEXT_STATUS: Record<BatchStatus, BatchStatus | null> = {
  LANDED: 'PRE_CHILLED',
  PRE_CHILLED: 'IN_TRANSIT',
  IN_TRANSIT: 'RECEIVED',
  RECEIVED: null,
};

export function getNextBatchStatus(current: BatchStatus): BatchStatus | null {
  return NEXT_STATUS[current];
}

export function isAllowedStatusTransition(current: BatchStatus, next: BatchStatus): boolean {
  return NEXT_STATUS[current] === next;
}