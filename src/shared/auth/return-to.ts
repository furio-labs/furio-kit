/**
 * Accepts only same-origin relative paths ("/reports?tab=1"). Rejects absolute
 * URLs, protocol-relative ("//host"), backslash tricks ("/\host") and control
 * characters (browsers strip tabs/newlines, turning "/\t/host" into "//host")
 * to prevent open redirects after login and logout.
 */
export function safeReturnTo(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return undefined
  // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting them is the point
  if (/[\u0000-\u001f\u007f]/.test(value)) return undefined
  return value
}
