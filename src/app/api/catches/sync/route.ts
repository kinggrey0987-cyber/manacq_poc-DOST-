import { POST as batchSyncPOST } from '../../batches/sync/route';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return batchSyncPOST(request);
}
