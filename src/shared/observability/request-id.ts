// Accept an upstream id (load balancer, gateway) only when it is short and
// plain; anything else is replaced, so clients cannot inject text into logs.
const SAFE_REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/

/** Returns `incoming` when it is a safe correlation id, otherwise a fresh UUID. */
export function resolveRequestId(incoming: string | null | undefined): string {
  return incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID()
}
