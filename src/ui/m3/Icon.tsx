/** Material Symbols Rounded (Apache-2.0), wght 400 — imported one by one (no icon font). */
import type { CSSProperties } from 'react'
import i_home from '@material-symbols/svg-400/rounded/home.svg?raw'
import i_homefill from '@material-symbols/svg-400/rounded/home-fill.svg?raw'
import i_menubook from '@material-symbols/svg-400/rounded/menu_book.svg?raw'
import i_menubookfill from '@material-symbols/svg-400/rounded/menu_book-fill.svg?raw'
import i_settings from '@material-symbols/svg-400/rounded/settings.svg?raw'
import i_arrowback from '@material-symbols/svg-400/rounded/arrow_back.svg?raw'
import i_search from '@material-symbols/svg-400/rounded/search.svg?raw'
import i_clouddone from '@material-symbols/svg-400/rounded/cloud_done.svg?raw'
import i_cloudoff from '@material-symbols/svg-400/rounded/cloud_off.svg?raw'
import i_sync from '@material-symbols/svg-400/rounded/sync.svg?raw'
import i_syncproblem from '@material-symbols/svg-400/rounded/sync_problem.svg?raw'
import i_checkbox from '@material-symbols/svg-400/rounded/check_box.svg?raw'
import i_calendartoday from '@material-symbols/svg-400/rounded/calendar_today.svg?raw'
import i_timer from '@material-symbols/svg-400/rounded/timer.svg?raw'
import i_priorityhigh from '@material-symbols/svg-400/rounded/priority_high.svg?raw'
import i_folder from '@material-symbols/svg-400/rounded/folder.svg?raw'
import i_link from '@material-symbols/svg-400/rounded/link.svg?raw'
import i_lightbulb from '@material-symbols/svg-400/rounded/lightbulb.svg?raw'
import i_gavel from '@material-symbols/svg-400/rounded/gavel.svg?raw'
import i_school from '@material-symbols/svg-400/rounded/school.svg?raw'
import i_key from '@material-symbols/svg-400/rounded/key.svg?raw'
import i_error from '@material-symbols/svg-400/rounded/error.svg?raw'
import i_info from '@material-symbols/svg-400/rounded/info.svg?raw'
import i_editnote from '@material-symbols/svg-400/rounded/edit_note.svg?raw'
import i_close from '@material-symbols/svg-400/rounded/close.svg?raw'
import i_check from '@material-symbols/svg-400/rounded/check.svg?raw'
import i_darkmode from '@material-symbols/svg-400/rounded/dark_mode.svg?raw'
import i_lightmode from '@material-symbols/svg-400/rounded/light_mode.svg?raw'
import i_palette from '@material-symbols/svg-400/rounded/palette.svg?raw'
import i_help from '@material-symbols/svg-400/rounded/help.svg?raw'
import i_history from '@material-symbols/svg-400/rounded/history.svg?raw'

import i_hub from '@material-symbols/svg-400/rounded/hub.svg?raw'
import i_hubfill from '@material-symbols/svg-400/rounded/hub-fill.svg?raw'
import i_barchart from '@material-symbols/svg-400/rounded/bar_chart.svg?raw'
import i_barchartfill from '@material-symbols/svg-400/rounded/bar_chart-fill.svg?raw'

const SVGS = {
  'hub': i_hub,
  'hub-fill': i_hubfill,
  'bar_chart': i_barchart,
  'bar_chart-fill': i_barchartfill,
  'home': i_home,
  'home-fill': i_homefill,
  'menu_book': i_menubook,
  'menu_book-fill': i_menubookfill,
  'settings': i_settings,
  'arrow_back': i_arrowback,
  'search': i_search,
  'cloud_done': i_clouddone,
  'cloud_off': i_cloudoff,
  'sync': i_sync,
  'sync_problem': i_syncproblem,
  'check_box': i_checkbox,
  'calendar_today': i_calendartoday,
  'timer': i_timer,
  'priority_high': i_priorityhigh,
  'folder': i_folder,
  'link': i_link,
  'lightbulb': i_lightbulb,
  'gavel': i_gavel,
  'school': i_school,
  'key': i_key,
  'error': i_error,
  'info': i_info,
  'edit_note': i_editnote,
  'close': i_close,
  'check': i_check,
  'dark_mode': i_darkmode,
  'light_mode': i_lightmode,
  'palette': i_palette,
  'help': i_help,
  'history': i_history,
} as const
export type IconName = keyof typeof SVGS

const inner = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')

/** Decorative by default (aria-hidden). Pass `label` only when the icon alone carries meaning. */
export function Icon({ name, size = 24, label, style, className }: { name: IconName; size?: number; label?: string; style?: CSSProperties; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'} width={size} height={size} viewBox="0 -960 960 960" fill="currentColor"
      style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: inner(SVGS[name]) }}
    />
  )
}
