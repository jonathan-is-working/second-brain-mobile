import { useEffect, useState } from 'react'
import { repoSetting, syncNow, useSyncStatus } from '../../app/service'
import { getSetting, setSetting } from '../../adapters/settings'
import { applyTheme, DEFAULT_THEME, dynamicColorAvailable, type ThemeSettings } from '../theme/theme'
import { Icon } from '../m3/Icon'
import { TopBar } from '../m3/components'
import { LABEL } from './SyncButton'
import { ServerSettings } from './ServerSettings'

const when = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })

const CHEATSHEET: Array<[string, string]> = [
  ['- [ ] Rendre le TP', 'tâche'],
  ['- [x] Rendre le TP', 'tâche faite'],
  ['2026-11-28, tomorrow, by Friday', 'échéance'],
  ['~2h, 90m', 'durée estimée'],
  ['!!! · !! · !3 · !4', 'priorité 1 à 4'],
  ['+Projet', 'projet'],
  ['[[Nom]]', 'lien vers une note'],
  ['Idea: · Decision: · TIL:', 'idée · décision · connaissance'],
]

export function Settings({ onBack, onChangeRepo }: { onBack: () => void; onChangeRepo: () => void }) {
  const s = useSyncStatus()
  const [repo, setRepo] = useState<string | null>(null)
  const [theme, setTheme] = useState<ThemeSettings>(DEFAULT_THEME)
  useEffect(() => {
    void repoSetting().then(setRepo)
    void getSetting<ThemeSettings>('theme', DEFAULT_THEME).then(setTheme)
  }, [])
  const update = (t: ThemeSettings) => { setTheme(t); applyTheme(t); void setSetting('theme', t) }

  return (
    <div className="app">
      <TopBar title="Réglages" onBack={onBack} />
      <main className="page no-nav">
        <ServerSettings />
        <section className="section">
          <h2 className="title-s on-variant">Synchronisation</h2>
          <ul className="list">
            <li>
              <button className="item two" onClick={onChangeRepo}>
                <Icon name="folder" className="lead-icon" />
                <span className="grow"><span className="title-m">Dépôt</span><span className="supporting body-m ellipsis">{repo ?? '—'}</span></span>
              </button>
            </li>
            <li>
              <div className="item two static">
                <Icon name="history" className="lead-icon" />
                <span className="grow">
                  <span className="title-m">{LABEL[s.kind]}</span>
                  <span className="supporting body-m">{s.message ?? (s.lastOk ? `Dernière synchro ${when.format(new Date(s.lastOk))}` : 'Jamais synchronisé')}</span>
                </span>
              </div>
            </li>
          </ul>
          <button className="btn m tonal block" disabled={s.kind === 'syncing' || s.kind === 'off'} onClick={() => void syncNow()}>
            <Icon name="sync" className={s.kind === 'syncing' ? 'spin' : undefined} />Synchroniser maintenant
          </button>
        </section>

        <section className="section">
          <h2 className="title-s on-variant">Apparence</h2>
          <div className="cbg" role="radiogroup" aria-label="Thème">
            {([['system', 'Système'], ['light', 'Clair'], ['dark', 'Sombre']] as const).map(([m, l]) => (
              <button key={m} role="radio" aria-checked={theme.mode === m} onClick={() => update({ ...theme, mode: m })}>{l}</button>
            ))}
          </div>
          {dynamicColorAvailable() && (
            <div className="cbg" role="radiogroup" aria-label="Couleurs">
              {([['wallpaper', 'Fond d’écran'], ['default', 'Indigo']] as const).map(([c, l]) => (
                <button key={c} role="radio" aria-checked={theme.color === c} onClick={() => update({ ...theme, color: c })}>{l}</button>
              ))}
            </div>
          )}
        </section>

        <section className="section">
          <h2 className="title-s on-variant">Aide-mémoire (compris par sb sans IA)</h2>
          <ul className="list">
            {CHEATSHEET.map(([k, v]) => (
              <li key={k}><div className="item static"><span className="grow"><code className="body-m">{k}</code><span className="supporting body-s">{v}</span></span></div></li>
            ))}
          </ul>
        </section>
        <p className="body-s on-variant about">Second Brain {__APP_VERSION__} · MIT OR Apache-2.0</p>
      </main>
    </div>
  )
}
