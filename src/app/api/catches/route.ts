import { GET as batchGET, POST as batchPOST } from '../batches/route';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return batchGET(request);
}

export async function POST(request: Request) {
  return batchPOST(request);
}
