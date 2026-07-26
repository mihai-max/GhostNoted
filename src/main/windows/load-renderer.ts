import type { BrowserWindow } from 'electron'
import { join } from 'node:path'

export const loadRenderer = async (
  window: BrowserWindow,
  surface: 'dashboard' | 'overlay'
): Promise<void> => {
  const developmentUrl = process.env.ELECTRON_RENDERER_URL
  if (developmentUrl) {
    const url = new URL(developmentUrl)
    url.searchParams.set('surface', surface)
    await window.loadURL(url.toString())
    return
  }

  await window.loadFile(join(__dirname, '../renderer/index.html'), {
    query: { surface }
  })
}
