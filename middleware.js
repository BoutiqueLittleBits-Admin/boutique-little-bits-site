import { NextResponse } from 'next/server';

// This branch is intentionally private and cannot accept orders or contacts.
export function middleware(request) {
  const user = process.env.STAGING_AUTH_USER;
  const password = process.env.STAGING_AUTH_SECRET;
  const headers = {'X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'private, no-store'};
  // Only Stripe's signed, test-only callback is reached without preview login.
  // The route rejects missing/invalid signatures, non-sandbox events and all other event types.
  if (request.nextUrl.pathname === '/api/qa-stripe-webhook' && request.method === 'POST') {
    const response = NextResponse.next();
    Object.entries(headers).forEach(([key,value])=>response.headers.set(key,value));
    return response;
  }
  if (!user || !password || password.length < 24) {
    return new NextResponse('Private preview unavailable', {status:503, headers});
  }
  const auth = request.headers.get('authorization') || '';
  const expected = 'Basic ' + btoa(user + ':' + password);
  let diff = auth.length ^ expected.length;
  for (let i = 0; i < expected.length; ++i) diff |= (auth.charCodeAt(i) || 0) ^ expected.charCodeAt(i);
  if (diff !== 0) {
    return new NextResponse('Private preview', {status:401, headers:{...headers,'WWW-Authenticate':'Basic realm="Little Bits private preview", charset="UTF-8"'}});
  }
  // Even authenticated visitors cannot initiate any API writes on the preview.
  if (request.nextUrl.pathname.startsWith('/api/') && !['GET','HEAD'].includes(request.method)) {
    return new NextResponse('Orders and contact submissions are disabled in this preview.', {status:503, headers});
  }
  if (request.nextUrl.pathname.startsWith('/studio')) {
    return new NextResponse('Not found', {status:404, headers});
  }
  const response = NextResponse.next();
  Object.entries(headers).forEach(([key,value])=>response.headers.set(key,value));
  return response;
}

export const config = {matcher: '/:path*'};
