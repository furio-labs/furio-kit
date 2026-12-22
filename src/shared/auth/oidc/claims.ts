import { type AuthUser, AuthUserSchema } from '../types'

const ROLES = AuthUserSchema.shape.role.options

/**
 * Maps ID token claims to the app user. The role comes from `roleClaim`
 * (a string or an array of strings); anything missing or unknown falls back
 * to the least-privileged role, never to a broader one.
 */
export function userFromClaims(claims: Record<string, unknown>, roleClaim: string): AuthUser {
  const raw = claims[roleClaim]
  const candidates = Array.isArray(raw) ? raw : [raw]
  const role = candidates.find((r): r is AuthUser['role'] => ROLES.includes(r)) ?? 'viewer'

  return AuthUserSchema.parse({
    id: claims.sub,
    email: claims.email,
    name: typeof claims.name === 'string' ? claims.name : undefined,
    role,
  })
}
