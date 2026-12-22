import type { NextRequest } from 'next/server'
import { handleAuthRoute } from '@/shared/auth/server'

export function GET(request: NextRequest) {
  return handleAuthRoute('callback', request)
}
