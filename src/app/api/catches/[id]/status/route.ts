import { PATCH as batchPATCH } from '../../../batches/[id]/status/route';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  return batchPATCH(request, context);
}
