import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import electronExecutable from 'electron'
import { _electron as electron } from 'playwright'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(scriptDirectory, '..')
const packaged = process.argv.includes('--packaged')
const packagedExecutable =
  process.platform === 'win32'
    ? join(projectRoot, 'release', 'win-unpacked', 'GhostNoted.exe')
    : undefined
if (packaged && !packagedExecutable) {
  throw new Error('Packaged end-to-end testing is configured for Windows builds.')
}
const userDataDirectory = await mkdtemp(join(tmpdir(), 'ghostnoted-e2e-'))
const resultsDirectory = join(projectRoot, 'test-results')
const setupScreenshot = join(resultsDirectory, 'setup.png')
const dashboardScreenshot = join(resultsDirectory, 'dashboard.png')
const overlayScreenshot = join(resultsDirectory, 'overlay.png')

await mkdir(resultsDirectory, { recursive: true })

const waitFor = async (predicate, message, timeoutMs = 8_000) => {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    const result = await predicate()
    if (result) return result
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100))
  }
  throw new Error(message)
}

const launch = async () =>
  electron.launch({
    executablePath: packaged ? packagedExecutable : electronExecutable,
    args: packaged ? [] : ['.'],
    cwd: projectRoot,
    env: {
      ...process.env,
      GHOSTNOTED_USER_DATA_DIR: userDataDirectory,
      GHOSTNOTED_E2E_SHORTCUTS: '1'
    }
  })

const rendererErrors = []
const observePage = (page) => {
  page.on('pageerror', (error) => rendererErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') rendererErrors.push(message.text())
  })
}

const closeElectronApp = async (electronApp) => {
  if (!electronApp) return
  await electronApp
    .evaluate(({ app: electronMainApp }) => electronMainApp.quit())
    .catch(() => undefined)
  await electronApp.close().catch(() => undefined)
}

let app
let restartedApp

try {
  app = await launch()
  app.on('window', observePage)

  await waitFor(
    () => app.windows().length >= 2,
    'Expected both dashboard and overlay BrowserWindows.'
  )

  for (const page of app.windows()) observePage(page)

  const dashboard = await waitFor(
    () =>
      app
        .windows()
        .find(
          (page) =>
            new URL(page.url()).searchParams.get('surface') === 'dashboard'
        ),
    'Dashboard window did not load.'
  )
  const overlay = await waitFor(
    () =>
      app
        .windows()
        .find(
          (page) => new URL(page.url()).searchParams.get('surface') === 'overlay'
        ),
    'Overlay window did not load.'
  )

  await dashboard.locator('h1', { hasText: 'Set up GhostNoted' }).waitFor()
  await overlay.locator('.liquid-overlay').waitFor()
  await dashboard.screenshot({ path: setupScreenshot, fullPage: true })

  assert.equal(await dashboard.locator('.setup-progress span').count(), 5)
  await dashboard.getByRole('button', { name: 'Continue' }).click()
  await dashboard
    .locator('h1', { hasText: 'Choose the assistant model' })
    .waitFor()
  assert.equal(
    await dashboard
      .getByRole('button', { name: /Ollama/ })
      .getAttribute('class'),
    'setup-provider-choice is-selected'
  )
  await dashboard.getByRole('button', { name: 'Save and continue' }).click()
  await dashboard.locator('h1', { hasText: 'Choose transcription' }).waitFor()
  await dashboard.getByRole('button', { name: 'Save and continue' }).click()
  await dashboard
    .locator('h1', { hasText: 'Set your privacy boundary' })
    .waitFor()
  await dashboard.getByRole('button', { name: 'Review setup' }).click()
  await dashboard
    .locator('h1', { hasText: 'Your routes are configured' })
    .waitFor()
  await dashboard.getByRole('button', { name: 'Finish setup' }).click()
  await dashboard.locator('h1', { hasText: 'Settings' }).waitFor()

  await dashboard.screenshot({ path: dashboardScreenshot, fullPage: true })
  await overlay.screenshot({ path: overlayScreenshot })

  assert.equal(await dashboard.title(), 'GhostNoted')
  assert.equal(await dashboard.locator('.provider-card').count(), 12)
  assert.equal(await dashboard.locator('.provider-card__body').count(), 0)
  assert.equal(
    await dashboard.evaluate(() => typeof window.meetingAssistant),
    'object'
  )

  const initial = await dashboard.evaluate(() =>
    window.meetingAssistant.getConfig()
  )
  assert.equal(initial.schemaVersion, 1)
  assert.equal(initial.selectedLlmProvider, 'ollama')
  assert.equal(initial.selectedTranscriptionProvider, 'whispercpp')
  assert.equal(initial.privacy.cloudAudioOptIn, false)
  assert.equal(initial.setup.completed, true)
  assert.match(initial.setup.completedAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.ok(!JSON.stringify(initial).includes('apiKey'))

  const initialOverlay = await dashboard.evaluate(() =>
    window.meetingAssistant.getOverlayState()
  )
  assert.equal(initialOverlay.visible, true)
  assert.equal(initialOverlay.clickThrough, true)
  if (process.platform === 'win32' || process.platform === 'darwin') {
    assert.equal(initialOverlay.captureProtection.level, 'enforced')
  }

  const shortcutRegistration = await app.evaluate(({ globalShortcut }) => ({
    toggleClickThrough: globalShortcut.isRegistered(
      'Alt+Shift+F10'
    ),
    toggleOverlay: globalShortcut.isRegistered('Alt+Shift+F11'),
    showDashboard: globalShortcut.isRegistered('Alt+Shift+F12')
  }))
  assert.deepEqual(shortcutRegistration, {
    toggleClickThrough: true,
    toggleOverlay: true,
    showDashboard: true
  })

  await dashboard.getByRole('button', { name: 'Configure Ollama' }).click()
  await dashboard.getByLabel('Endpoint').waitFor()
  assert.equal(await dashboard.getByLabel('Enable Ollama').isChecked(), true)

  const missingCloudConsent = await dashboard.evaluate(async () => {
    try {
      await window.meetingAssistant.selectProvider('transcription', 'deepgram')
      return ''
    } catch (error) {
      return error instanceof Error ? error.message : String(error)
    }
  })
  assert.match(missingCloudConsent, /Enable cloud audio/)

  const cloudEnabled = await dashboard.evaluate(async () => {
    await window.meetingAssistant.patchPrivacy({ cloudAudioOptIn: true })
    return window.meetingAssistant.selectProvider('transcription', 'deepgram')
  })
  assert.equal(cloudEnabled.selectedTranscriptionProvider, 'deepgram')
  assert.equal(cloudEnabled.providers.deepgram.enabled, true)

  const cloudDisabled = await dashboard.evaluate(async () =>
    window.meetingAssistant.patchPrivacy({ cloudAudioOptIn: false })
  )
  assert.equal(cloudDisabled.selectedTranscriptionProvider, 'whispercpp')

  const credentialConfigured = await dashboard.evaluate(async () => {
    const configured = await window.meetingAssistant.setSecret(
      'openai',
      'e2e-secret-that-must-not-leak'
    )
    return {
      source: configured.providers.openai.credentialSource,
      serialized: JSON.stringify(configured)
    }
  })
  assert.equal(credentialConfigured.source, 'vault')
  assert.ok(!credentialConfigured.serialized.includes('e2e-secret-that-must-not-leak'))

  const credentialDeleted = await dashboard.evaluate(() =>
    window.meetingAssistant.deleteSecret('openai')
  )
  assert.equal(credentialDeleted.providers.openai.credentialSource, 'missing')

  const validation = await dashboard.evaluate(() =>
    window.meetingAssistant.validateProvider('openai')
  )
  assert.equal(validation.ok, false)
  assert.match(validation.message, /OPENAI_API_KEY/)

  const curatedCatalog = await dashboard.evaluate(() =>
    window.meetingAssistant.discoverModels('openai')
  )
  assert.equal(curatedCatalog.source, 'curated')
  assert.ok(curatedCatalog.models.includes('gpt-5.6-terra'))

  const eventState = await dashboard.evaluate(async () => {
    const event = new Promise((resolveEvent) => {
      const unsubscribe = window.meetingAssistant.onOverlayStateChanged(
        (state) => {
          unsubscribe()
          resolveEvent(state)
        }
      )
    })
    await window.meetingAssistant.patchOverlay({ clickThrough: false })
    return event
  })
  assert.equal(eventState.clickThrough, false)

  const interactiveNativeState = await app.evaluate(({ BrowserWindow }) => {
    const overlayWindow = BrowserWindow.getAllWindows().find(
      (candidate) =>
        new URL(candidate.webContents.getURL()).searchParams.get('surface') ===
        'overlay'
    )
    return overlayWindow
      ? {
          focusable: overlayWindow.isFocusable(),
          visible: overlayWindow.isVisible()
        }
      : undefined
  })
  assert.deepEqual(interactiveNativeState, {
    focusable: true,
    visible: true
  })

  const hiddenOverlay = await dashboard.evaluate(() =>
    window.meetingAssistant.patchOverlay({ visible: false })
  )
  assert.equal(hiddenOverlay.visible, false)
  await waitFor(
    () =>
      app.evaluate(({ BrowserWindow }) => {
        const overlayWindow = BrowserWindow.getAllWindows().find(
          (candidate) =>
            new URL(candidate.webContents.getURL()).searchParams.get(
              'surface'
            ) === 'overlay'
        )
        return overlayWindow ? !overlayWindow.isVisible() : false
      }),
    'Overlay BrowserWindow did not hide.'
  )

  const restoredOverlay = await dashboard.evaluate(() =>
    window.meetingAssistant.patchOverlay({
      visible: true,
      clickThrough: true,
      captureProtection: true
    })
  )
  assert.equal(restoredOverlay.visible, true)
  assert.equal(restoredOverlay.clickThrough, true)
  const passiveNativeState = await waitFor(
    () =>
      app.evaluate(({ BrowserWindow }) => {
        const overlayWindow = BrowserWindow.getAllWindows().find(
          (candidate) =>
            new URL(candidate.webContents.getURL()).searchParams.get(
              'surface'
            ) === 'overlay'
        )
        if (!overlayWindow?.isVisible()) return undefined
        return {
          focusable: overlayWindow.isFocusable(),
          visible: overlayWindow.isVisible(),
          alwaysOnTop: overlayWindow.isAlwaysOnTop()
        }
      }),
    'Overlay BrowserWindow did not restore.'
  )
  assert.deepEqual(passiveNativeState, {
    focusable: false,
    visible: true,
    alwaysOnTop: true
  })

  const updatedProvider = await dashboard.evaluate(async () => {
    const config = await window.meetingAssistant.getConfig()
    return window.meetingAssistant.updateProvider({
      ...config.providers.ollama,
      credentialSource: undefined,
      baseUrl: 'http://127.0.0.1:22555'
    })
  })
  assert.equal(updatedProvider.providers.ollama.baseUrl, 'http://127.0.0.1:22555')

  await closeElectronApp(app)
  app = undefined

  restartedApp = await launch()
  restartedApp.on('window', observePage)
  const restartedDashboard = await waitFor(
    () =>
      restartedApp
        .windows()
        .find(
          (page) =>
            new URL(page.url()).searchParams.get('surface') === 'dashboard'
        ),
    'Dashboard did not return after restart.'
  )
  observePage(restartedDashboard)
  await restartedDashboard.locator('h1', { hasText: 'Settings' }).waitFor()

  const persisted = await restartedDashboard.evaluate(() =>
    window.meetingAssistant.getConfig()
  )
  assert.equal(persisted.providers.ollama.baseUrl, 'http://127.0.0.1:22555')
  assert.equal(persisted.privacy.cloudAudioOptIn, false)
  assert.equal(persisted.selectedTranscriptionProvider, 'whispercpp')
  assert.equal(persisted.setup.completed, true)

  assert.deepEqual(rendererErrors, [])

  const settingsFile = await readFile(
    join(userDataDirectory, 'settings.v1.json'),
    'utf8'
  )
  assert.ok(!settingsFile.includes('apiKey'))
  assert.ok(!settingsFile.includes('e2e-secret-that-must-not-leak'))

  console.log(
    JSON.stringify(
      {
        windows: 2,
        packaged,
        providerRows: 12,
        rendererErrors: 0,
        persistedSettings: true,
        privacyRouting: true,
        encryptedCredentialRoundTrip: true,
        configurationFlow: true,
        globalShortcutsRegistered: true,
        nativeOverlayBehavior: true,
        screenshots: [setupScreenshot, dashboardScreenshot, overlayScreenshot]
      },
      null,
      2
    )
  )
} finally {
  await closeElectronApp(app)
  await closeElectronApp(restartedApp)
  await rm(userDataDirectory, { recursive: true, force: true })
}
