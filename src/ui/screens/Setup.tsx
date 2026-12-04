import { useEffect, useState } from 'react'
import { BRANCH, loadStatus, repoSetting, syncNow } from '../../app/service'
import { GitHub, GitHubError, parseRepo } from '../../adapters/github'
import { setSetting, setToken } from '../../adapters/settings'
import { wipeLocal } from '../../adapters/store'
import { Icon } from '../m3/Icon'
import { TopBar } from '../m3/components'

const NEW_TOKEN = 'https://github.com/settings/personal-access-tokens/new'

/** Connect the app to the journal repository (also used to change repository or token). */
export function Setup({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const [repo, setRepo] = useState('')
  const [token, setTok] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [previous, setPrevious] = useState<string | null>(null)

  useEffect(() => { void repoSetting().then((r) => { setPrevious(r); if (r) setRepo(r) }) }, [])

  const connect = async () => {
    setErr(null)
    const ref = parseRepo(repo)
    if (!ref) { setErr('Dépôt attendu sous la forme utilisateur/nom.'); return }
    if (!token.trim()) { setErr('Colle le jeton GitHub.'); return }
    setBusy(true)
    try {
      const gh = new GitHub({ ...ref, branch: BRANCH }, token.trim())
      const r = await gh.check()
      if (!r.push) { setErr('Ce jeton ne peut pas écrire : donne-lui Contents en Read and write.'); return }
      if (!(await gh.head())) { setErr('Le dépôt est vide : lance `sb sync init <url>` sur le PC d’abord.'); return }
      const name = `${ref.owner}/${ref.repo}`
      if (previous && previous.toLowerCase() !== name.toLowerCase()) await wipeLocal()
      await setSetting('repo', name)
      await setToken(token.trim())
      await loadStatus()
      await syncNow()
      onDone()
    } catch (e) {
      if (e instanceof GitHubError && e.status === 401) setErr('Jeton refusé : vérifie qu’il est complet et pas expiré.')
      else if (e instanceof GitHubError && e.status === 404) setErr('Dépôt introuvable, ou ce jeton n’y a pas accès.')
      else setErr('GitHub injoignable : vérifie la connexion.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <TopBar title={onBack ? 'Dépôt du journal' : 'Second Brain'} onBack={onBack} />
      <main className="page no-nav">
        {!onBack && (
          <div className="hero">
            <h2 className="headline-s emph">Ton journal, sur le PC et ici</h2>
            <p className="body-l">Les notes sont partagées avec <code>sb</code> par ton dépôt GitHub privé. Tu écris hors ligne, elles partent dès que le réseau revient, et les modifications faites des deux côtés sont fusionnées.</p>
          </div>
        )}
        <form className="stack setup-form" onSubmit={(e) => { e.preventDefault(); void connect() }}>
          <label className="field">
            <span className="body-s">Dépôt GitHub</span>
            <input name="repo" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="utilisateur/second-brain-journal…" value={repo} onChange={(e) => setRepo(e.target.value)} />
          </label>
          <label className="field">
            <span className="body-s">Jeton d’accès</span>
            <input name="token" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="github_pat_…" value={token} onChange={(e) => setTok(e.target.value)} />
            <small className="body-s">Gardé chiffré sur le téléphone (Android Keystore).</small>
          </label>
          {err && <div className="error-box body-m" role="alert">{err}</div>}
          <button className="btn m filled block" disabled={busy}>
            <Icon name={busy ? 'sync' : 'key'} className={busy ? 'spin' : undefined} />{busy ? 'Connexion…' : 'Connecter'}
          </button>
        </form>
        <section className="section">
          <h2 className="title-s on-variant">Créer le jeton</h2>
          <ol className="steps body-m">
            <li>Ouvre <a href={NEW_TOKEN} target="_blank" rel="noreferrer">github.com › Fine-grained token</a>.</li>
            <li><b>Repository access</b> : <i>Only select repositories</i> → ton dépôt du journal.</li>
            <li><b>Permissions › Contents</b> : <i>Read and write</i>.</li>
            <li><b>Expiration</b> : la plus longue possible, puis <i>Generate token</i> et colle-le ici.</li>
          </ol>
        </section>
      </main>
    </div>
  )
}
