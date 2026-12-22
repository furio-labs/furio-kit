import 'server-only'
import { EncryptJWT, jwtDecrypt } from 'jose'

/**
 * Encrypted, authenticated cookie payloads (compact JWE, dir + A256GCM).
 * The key is SHA-256(AUTH_SECRET); `purpose` is bound as the JWE audience so a
 * token sealed for one cookie (the login transaction) is rejected as another
 * (the session).
 */
async function key(secret: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)))
}

export async function seal(
  payload: Record<string, unknown>,
  secret: string,
  purpose: string,
  maxAgeSec: number
): Promise<string> {
  return new EncryptJWT(payload)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setAudience(purpose)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSec}s`)
    .encrypt(await key(secret))
}

/** Returns the payload, or null when the token is malformed, tampered, expired or for another purpose. */
export async function unseal(
  token: string | undefined,
  secret: string,
  purpose: string
): Promise<Record<string, unknown> | null> {
  if (!token) return null
  try {
    const { payload } = await jwtDecrypt(token, await key(secret), {
      audience: purpose,
      keyManagementAlgorithms: ['dir'],
      contentEncryptionAlgorithms: ['A256GCM'],
    })
    return payload
  } catch {
    return null
  }
}
