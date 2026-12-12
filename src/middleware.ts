import { NextResponse, type NextRequest } from 'next/server';
import { isBotBuilderEnabled } from '@/lib/flags';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    !isBotBuilderEnabled() &&
    (pathname === '/app/builder' ||
      pathname.startsWith('/app/builder/') ||
      pathname === '/api/builder' ||
      pathname.startsWith('/api/builder/'))
  ) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Not found' } },
        { status: 404 }
      );
    }
    return NextResponse.rewrite(new URL('/__disabled_builder_404__', request.url), {
      status: 404,
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/app/builder/:path*', '/api/builder/:path*'],
};
