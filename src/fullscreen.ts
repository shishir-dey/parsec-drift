export function setupFullscreen(notice: (message: string) => void): void {
  const button = document.querySelector<HTMLButtonElement>('#fullscreen')!
  const root = document.documentElement
  if (!document.fullscreenEnabled || !root.requestFullscreen || !document.exitFullscreen) {
    button.hidden = true
    return
  }

  function sync() {
    const active = !!document.fullscreenElement
    const label = active ? 'Exit fullscreen' : 'Enter fullscreen'
    button.title = label + ' (F)'
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(active))
  }

  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await root.requestFullscreen()
    } catch {
      sync()
      notice('The browser blocked the fullscreen change.')
    }
  }

  sync()
  document.addEventListener('fullscreenchange', sync)
  button.onclick = toggle
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyF' || e.defaultPrevented || e.repeat || e.isComposing ||
        e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.matches('input, textarea, select'))) return
    e.preventDefault()
    void toggle()
  })
}
