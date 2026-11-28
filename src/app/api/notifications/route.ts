import { GET as smsGET } from '../sms/route';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return smsGET(request);
}
