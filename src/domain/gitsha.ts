/** Git blob id (SHA-1 of "blob <size>\0<bytes>"), to compare local notes with the remote tree without downloading. */
const enc = new TextEncoder()

export async function blobSha(text: string): Promise<string> {
  const body = enc.encode(text)
  const head = enc.encode(`blob ${body.length}\0`)
  const all = new Uint8Array(head.length + body.length)
  all.set(head); all.set(body, head.length)
  const d = new Uint8Array(await crypto.subtle.digest('SHA-1', all))
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('')
}
