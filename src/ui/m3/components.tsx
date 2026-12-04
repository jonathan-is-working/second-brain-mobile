import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** Small top app bar (64 dp); surface container tint once the page scrolls (OnScroll). */
export function TopBar({ title, onBack, actions, scroller }: { title: ReactNode; onBack?: () => void; actions?: ReactNode; scroller?: HTMLElement | null }) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const el: HTMLElement | Window = scroller ?? window
    const on = () => setScrolled((scroller ? scroller.scrollTop : window.scrollY) > 4)
    on(); el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, [scroller])
  return (
    <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="row">
        {onBack && <button className="icon-btn" aria-label="Retour" onClick={onBack}><Icon name="arrow_back" /></button>}
        <h1 className="title-l">{title}</h1>
        {actions}
      </div>
    </header>
  )
}

export type Tab = 'today' | 'journal' | 'brain' | 'activity'

export function NavBar({ current, onNavigate, hidden }: { current: Tab | null; onNavigate: (t: Tab) => void; hidden?: boolean }) {
  const items: Array<{ id: Tab; label: string; icon: IconName; iconOn: IconName }> = [
    { id: 'today', label: "Aujourd'hui", icon: 'home', iconOn: 'home-fill' },
    { id: 'journal', label: 'Journal', icon: 'menu_book', iconOn: 'menu_book-fill' },
    { id: 'brain', label: 'Graphe', icon: 'hub', iconOn: 'hub-fill' },
    { id: 'activity', label: 'Activité', icon: 'bar_chart', iconOn: 'bar_chart-fill' },
  ]
  if (hidden) return null
  return (
    <nav className="navbar" aria-label="Navigation principale">
      <div className="items">
        {items.map((it) => (
          <button key={it.id} aria-current={current === it.id ? 'page' : undefined} onClick={() => onNavigate(it.id)}>
            <span className="indicator"><Icon name={current === it.id ? it.iconOn : it.icon} /></span>
            <span className="label-m">{it.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

/** M3 dialog (native <dialog>: focus trapped, Escape / back closes). */
export function Dialog({ open, onClose, icon, title, children, actions }: { open: boolean; onClose: () => void; icon?: IconName; title: string; children?: ReactNode; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="m3-dialog" onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose() }} aria-labelledby="dlg-title">
      {open && (
        <>
          {icon && <div className="dialog-icon"><Icon name={icon} /></div>}
          <h2 id="dlg-title" className="headline-s">{title}</h2>
          {children && <div className="body body-m">{children}</div>}
          <div className="actions">{actions}</div>
        </>
      )}
    </dialog>
  )
}

/** Snackbar with aria-live; disappears after 4 s. */
export function useSnackbar(): [ReactNode, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = (m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 4000)
  }
  const node = <div aria-live="polite">{msg && <div className="snackbar body-m">{msg}</div>}</div>
  return [node, show]
}
