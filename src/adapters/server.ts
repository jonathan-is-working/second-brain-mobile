import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { useEffect, useSyncExternalStore } from 'react'
import { getSecret, removeSecret, setSecret } from './settings'

export type ServerSettings = { url: string; token: string; cacheId: string }

const key = 'brain_server'
const listeners = new Set<() => void>()
let configured = false
let loaded = false

function publish(value: boolean) {
  configured = value
  loaded = true
  for (const listener of listeners) listener()
}

export async function getServerSettings(): Promise<ServerSettings | null> {
  const saved = await getSecret(key)
  if (!saved) return null
  return JSON.parse(saved) as ServerSettings
}

export function useServerConfigured(): boolean {
  useEffect(() => {
    if (!loaded) void getServerSettings().then((settings) => { if (!loaded) publish(settings !== null) }).catch(() => undefined)
  }, [])
  return useSyncExternalStore(
    subscribe,
    () => configured,
  )
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export class ServerError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function normalizeUrl(address: string) {
  let url: URL
  try { url = new URL(address.trim()) } catch { throw new ServerError(400, 'Saisis une adresse HTTPS valide.') }
  const localDev = !Capacitor.isNativePlatform() && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !localDev) || url.username || url.password || url.search || url.hash) {
    throw new ServerError(400, 'Saisis l’adresse HTTPS du serveur, sans identifiants.')
  }
  return url.href.replace(/\/+$/, '')
}

async function request<T>(settings: ServerSettings, path: string, init?: RequestInit): Promise<T> {
  if (!path.startsWith('/v1/')) throw new ServerError(400, 'Adresse de requête invalide.')
  const url = settings.url + path
  const headers = { Authorization: 'Bearer ' + settings.token, Accept: 'application/json', 'Content-Type': 'application/json' }
  let responseStatus: number
  let data: unknown
  try {
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.request({
        url, method: init?.method ?? 'GET', headers, responseType: 'json',
        data: typeof init?.body === 'string' ? JSON.parse(init.body) as unknown : undefined,
        connectTimeout: 8000, readTimeout: 12000, disableRedirects: true,
      })
      responseStatus = res.status
      data = res.data
    } else {
      const res = await fetch(url, { ...init, headers, redirect: 'error', signal: init?.signal ?? AbortSignal.timeout(12000) })
      responseStatus = res.status
      data = await res.json().catch(() => null)
    }
  } catch {
    throw new ServerError(0, 'Serveur injoignable.')
  }
  if (responseStatus < 200 || responseStatus >= 300) {
    const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' ? data.error : null
    if (responseStatus === 401) throw new ServerError(401, 'Jeton du serveur refusé.')
    throw new ServerError(responseStatus, message ?? 'Le serveur n’a pas pu traiter la demande.')
  }
  if (!data || typeof data !== 'object') throw new ServerError(502, 'Réponse du serveur invalide.')
  return data as T
}

export async function configureServer(address: string, token: string) {
  const url = normalizeUrl(address)
  const previous = await getServerSettings()
  const same = previous?.url === url && previous.token === token.trim()
  const settings = { url, token: token.trim(), cacheId: (same && previous.cacheId) || crypto.randomUUID() }
  if (!settings.token) throw new ServerError(400, 'Saisis le jeton du serveur.')
  const health = await request<{ ok: boolean; version: number }>(settings, '/v1/health')
  if (!health.ok || health.version !== 1) throw new ServerError(502, 'Version du serveur incompatible.')
  await setSecret(key, JSON.stringify(settings))
  publish(true)
  if (!same) window.dispatchEvent(new Event('brain-server-changed'))
  return settings
}

export async function disconnectServer() {
  await removeSecret(key)
  publish(false)
  window.dispatchEvent(new Event('brain-server-changed'))
}

export async function serverRequest<T>(path: string, init?: RequestInit, expectedUrl?: string): Promise<T> {
  const settings = await getServerSettings()
  if (!settings) throw new ServerError(412, 'Connecte le serveur dans les réglages.')
  if (expectedUrl && expectedUrl !== settings.url) throw new ServerError(412, 'Le serveur a changé.')
  return request<T>(settings, path, init)
}
