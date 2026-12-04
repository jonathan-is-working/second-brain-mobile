/** Preferences (plain) and the GitHub token (Android Keystore, SecretStore plugin). */
import { registerPlugin } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const { value } = await Preferences.get({ key })
  if (value === null) return fallback
  try { return JSON.parse(value) as T } catch { return fallback }
}
export const setSetting = (key: string, v: unknown) => Preferences.set({ key, value: JSON.stringify(v) })

const SecretStore = registerPlugin<{
  get(o: { key: string }): Promise<{ value: string | null }>
  set(o: { key: string; value: string }): Promise<void>
  remove(o: { key: string }): Promise<void>
}>('SecretStore', {
  // Browser (dev only): session memory, never persisted.
  web: () => {
    const m = new Map<string, string>()
    return {
      get: async ({ key }: { key: string }) => ({ value: m.get(key) ?? null }),
      set: async ({ key, value }: { key: string; value: string }) => { m.set(key, value) },
      remove: async ({ key }: { key: string }) => { m.delete(key) },
    }
  },
})

export const getSecret = async (key: string) => (await SecretStore.get({ key })).value
export const setSecret = (key: string, value: string) => SecretStore.set({ key, value })
export const removeSecret = (key: string) => SecretStore.remove({ key })

export const getToken = () => getSecret('github_token')
export const setToken = (value: string) => setSecret('github_token', value)
export const removeToken = () => removeSecret('github_token')
