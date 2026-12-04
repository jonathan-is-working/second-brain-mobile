import { useEffect, useState } from 'react'
import { configureServer, disconnectServer, getServerSettings, serverRequest } from '../../adapters/server'
import { runJob } from '../server'

type Diagnostics = {
  database_ok: boolean
  foreign_keys_ok: boolean
  pending_blocks: number
  failed_blocks: number
  journal_sync: boolean
  calendar_enabled: boolean
  provider: string
  provider_configured: boolean
  ui_language: string
}

export function ServerSettings() {
  const [address, setAddress] = useState('')
  const [token, setToken] = useState('')
  const [connected, setConnected] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null)
  const [checking, setChecking] = useState(false)
  const [diagnosticError, setDiagnosticError] = useState('')

  useEffect(() => {
    let active = true
    void getServerSettings().then((settings) => {
      if (!active || !settings) return
      setAddress(settings.url)
      setConnected(true)
    }).catch(() => {
      if (!active) return
      setError(true)
      setMessage('Réglages du serveur indisponibles.')
    })
    return () => { active = false }
  }, [])

  async function connect() {
    setBusy(true)
    setMessage('')
    try {
      const previous = await getServerSettings()
      const savedToken = address.trim().replace(/\/+$/, '') === previous?.url ? previous.token : ''
      const settings = await configureServer(address, token || savedToken)
      setAddress(settings.url)
      setDiagnostics(null)
      setToken('')
      setConnected(true)
      setError(false)
      setMessage('Serveur joignable.')
    } catch (e) {
      setError(true)
      setMessage(e instanceof Error ? e.message : 'Connexion impossible.')
    } finally { setBusy(false) }
  }

  async function disconnect() {
    setBusy(true)
    try {
      await disconnectServer()
      setAddress('')
      setToken('')
      setConnected(false)
      setDiagnostics(null)
      setMessage('')
    } catch {
      setError(true)
      setMessage('Déconnexion impossible.')
    } finally { setBusy(false) }
  }

  async function check(language?: string) {
    setChecking(true)
    setDiagnosticError('')
    try {
      if (language) await runJob('ui_language', { language })
      setDiagnostics(await serverRequest<Diagnostics>('/v1/doctor'))
    } catch (e) {
      setDiagnosticError(e instanceof Error ? e.message : 'Diagnostic indisponible.')
    } finally { setChecking(false) }
  }

  return (
    <section className="section">
      <h2 className="title-s on-variant">Serveur Second Brain</h2>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); void connect() }}>
        <label className="field">
          <span className="body-s">Adresse HTTPS</span>
          <input type="url" name="server-url" autoComplete="url" inputMode="url" autoCapitalize="none" spellCheck={false} value={address} onChange={(event) => setAddress(event.target.value)} required />
        </label>
        <label className="field">
          <span className="body-s">Jeton d’accès</span>
          <input type="password" name="server-token" autoComplete="off" value={token} placeholder={connected ? 'Jeton enregistré' : undefined} onChange={(event) => setToken(event.target.value)} required={!connected} />
        </label>
        {message && <p className={error ? 'error-box body-m' : 'body-m'} role={error ? 'alert' : 'status'}>{message}</p>}
        <button className="btn m filled block" disabled={busy}>{busy ? 'Vérification…' : connected ? 'Tester la connexion' : 'Connecter'}</button>
        {connected && <button className="btn m tonal block" type="button" disabled={busy} onClick={() => void disconnect()}>Déconnecter</button>}
      </form>
      {connected && (
        <details className="surface-card">
          <summary className="title-m">Diagnostic du serveur</summary>
          <div className="stack">
            <button type="button" className="btn tonal" disabled={checking} onClick={() => void check()}>{checking ? 'Vérification…' : 'Vérifier le serveur'}</button>
            {diagnosticError && <p className="error-box body-m" role="alert">{diagnosticError}</p>}
            {diagnostics && (
              <>
                <ul className="body-m">
                  <li>{diagnostics.database_ok && diagnostics.foreign_keys_ok ? 'Base de données vérifiée' : 'Intégrité de la base à vérifier'}</li>
                  <li>{diagnostics.journal_sync ? 'Synchro Git active' : 'Synchro Git inactive'}</li>
                  <li>{diagnostics.calendar_enabled ? 'Intégration Google Calendar activée' : 'Intégration Google Calendar désactivée'}</li>
                  <li>{diagnostics.provider_configured ? `Fournisseur IA : ${diagnostics.provider}` : 'Fournisseur IA indisponible'}</li>
                  <li>{diagnostics.pending_blocks} en attente · {diagnostics.failed_blocks} en échec</li>
                </ul>
                <label className="field">
                  <span className="body-s">Langue du dashboard PC</span>
                  <select name="dashboard-language" aria-label="Langue du dashboard PC" value={diagnostics.ui_language} disabled={checking} onChange={(event) => void check(event.target.value)}>
                    <option value="fr">Français</option><option value="en">English</option>
                  </select>
                </label>
              </>
            )}
          </div>
        </details>
      )}
    </section>
  )
}
