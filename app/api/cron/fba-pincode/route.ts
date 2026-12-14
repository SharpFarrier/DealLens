import { NextResponse } from 'next/server';
import { isCron } from '@/lib/auth';
import { checkFbaPincodes } from '@/lib/fbaPincode';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Daily FBA delivery check for Mumbai pincodes, called by the GitHub morning job after the
// Live status check. Safe to call again: pairs already checked today are skipped.
export async function GET(req: Request) {
  if (!isCron(req)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  try {
    const r = await checkFbaPincodes(Date.now() + 240_000);
    return NextResponse.json({ status: 'ok', ...r });
  } catch (e) {
    return NextResponse.json({ status: 'error', error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
