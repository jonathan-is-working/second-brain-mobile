import { syncNow, useSyncStatus, type SyncStatus } from '../../app/service'
import { Icon, type IconName } from '../m3/Icon'

const ICON: Record<SyncStatus['kind'], IconName> = {
  off: 'cloud_off', idle: 'cloud_done', syncing: 'sync', ok: 'cloud_done', offline: 'cloud_off', error: 'sync_problem',
}
export const LABEL: Record<SyncStatus['kind'], string> = {
  off: 'Synchro non configurée', idle: 'Synchroniser', syncing: 'Synchronisation…', ok: 'Synchronisé', offline: 'Hors ligne', error: 'Synchro en échec',
}

export function SyncButton() {
  const s = useSyncStatus()
  return (
    <button
      className={`icon-btn sync-btn ${s.kind}`} aria-label={`${LABEL[s.kind]}${s.message ? ` : ${s.message}` : ''}`}
      onClick={() => void syncNow()} disabled={s.kind === 'off'}
    >
      <Icon name={ICON[s.kind]} className={s.kind === 'syncing' ? 'spin' : undefined} />
    </button>
  )
}
