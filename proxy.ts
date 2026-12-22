import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { getAuthAdapter } from '@/shared/auth/server'
import { resolveRequestId } from '@/shared/observability'

const PUBLIC_PATHS = ['/login', '/api/auth', '/403']

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/**
 * Continues the request with a validated `x-request-id`, set both on the
 * request (so Server Components, Route Handlers and logs can read it through
 * `headers()`) and on the response (so clients can quote it in bug reports).
 */
function next(request: NextRequest): NextResponse {
  const requestId = resolveRequestId(request.headers.get('x-request-id'))
  const headers = new Headers(request.headers)
  headers.set('x-request-id', requestId)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('x-request-id', requestId)
  return response
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl

  if (isPublic(pathname)) return next(request)

  const authAdapter = await getAuthAdapter()
  const session = await authAdapter.validateRequest(request)

  if (!session) {
    const loginUrl = authAdapter.getLoginUrl(pathname)
    return NextResponse.redirect(new URL(loginUrl, request.url))
  }

  return next(request)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
