import type { NextRequest } from 'next/server';
import { getTarget, mayBeIPad } from '@/lib/getTarget';
import { macOrIPadPage } from '@/lib/macOrIPadPage';

// The answer depends on the phone, so nothing in between may remember it
const HEADERS = { 'Cache-Control': 'no-store', Vary: 'User-Agent' };

/** The one link the app shares: www.mesgana.com/get, or /get?lang=am from its Amharic version */
export function GET(request: NextRequest) {
  const userAgent = request.headers.get('user-agent') ?? '';
  const lang = request.nextUrl.searchParams.get('lang');
  const target = getTarget(userAgent, lang);

  if (mayBeIPad(userAgent)) {
    return new Response(macOrIPadPage(target, lang), {
      headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
  return new Response(null, { status: 307, headers: { ...HEADERS, Location: target } });
}
