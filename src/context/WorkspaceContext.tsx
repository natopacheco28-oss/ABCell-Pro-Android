import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { errorMessage, type SectionId, type ThemeName } from '../shared/api'
import { runBackHandlers } from '../mobile/backStack'
import { exitApp as exitAppNative } from '../mobile/printerBridge'

// Reexport para pantallas y shell.
export type Section = SectionId
export type ToastTone = 'success' | 'error' | 'info'
export interface ToastMessage { id: number; message: string; tone: ToastTone }
export interface SessionInfo { user: string; role: 'admin' | 'user' }

interface WorkspaceValue {
  section: Section
  navigate: (s: Section) => void
  selectedFolio: number | null
  selectOrder: (folio: number | null) => void
  refreshVersion: number
  refreshAll: () => void
  toasts: ToastMessage[]
  notify: (message: string, tone?: ToastTone) => void
  dismissToast: (id: number) => void
  theme: ThemeName
  changeTheme: (t: ThemeName) => Promise<void>
  session: SessionInfo
  updateSession: (s: SessionInfo) => void
  isAdmin: boolean
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null)

interface ProviderProps {
  children: ReactNode
  theme: ThemeName
  onThemeChange: (t: ThemeName) => Promise<void>
  session: SessionInfo
  onSessionChange?: (s: SessionInfo) => void
}

export function WorkspaceProvider({ children, theme, onThemeChange, session: initialSession, onSessionChange }: ProviderProps) {
  const [session, setSession] = useState<SessionInfo>(initialSession)
  useEffect(() => { setSession(initialSession) }, [initialSession])
  const updateSession = useCallback((s: SessionInfo) => {
    setSession(s)
    onSessionChange?.(s)
  }, [onSessionChange])
  const [section, setSection] = useState<Section>('dashboard')
  const [selectedFolio, setSelectedFolio] = useState<number | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextToast = useRef(1)

  const dismissToast = useCallback((id: number) => {
    setToasts((items) => items.filter((i) => i.id !== id))
  }, [])
  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextToast.current++
    setToasts((items) => [...items.slice(-3), { id, message, tone }])
    globalThis.setTimeout(() => dismissToast(id), 4800)
  }, [dismissToast])
  const changeTheme = useCallback(async (next: ThemeName) => {
    try {
      await onThemeChange(next)
      notify(`Tema ${next === 'dark' ? 'oscuro' : 'claro'} aplicado.`)
    } catch (e) {
      notify(`No se pudo guardar el tema: ${errorMessage(e)}`, 'error')
    }
  }, [onThemeChange, notify])

  const navigate = useCallback((s: Section) => { setSection(s); try { globalThis.scrollTo({ top: 0 }) } catch { /* noop */ } }, [])

  // Botón atrás del teléfono:
  // 1) Cierra la ventana abierta más reciente (Modal, detalle de orden, edición).
  // 2) Si no hay ventana, vuelve a Panel.
  // 3) En Panel avisa primero; el segundo toque seguido sale de la app.
  useBackButton(section, selectedFolio, setSection, setSelectedFolio, notify)

  const value = useMemo<WorkspaceValue>(() => ({
    section, navigate,
    selectedFolio, selectOrder: setSelectedFolio,
    refreshVersion, refreshAll: () => setRefreshVersion((v) => v + 1),
    toasts, notify, dismissToast,
    theme, changeTheme,
    session, updateSession, isAdmin: session.role === 'admin',
  }), [section, selectedFolio, refreshVersion, toasts, notify, dismissToast, theme, changeTheme, session, updateSession])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

let backExitArmed = false
let backExitTimer: ReturnType<typeof setTimeout> | null = null
function disarmBackExit() {
  backExitArmed = false
  if (backExitTimer) { clearTimeout(backExitTimer); backExitTimer = null }
}
let historyExitRequested = false
function tryExitApp(): boolean {
  // Salida nativa Android (PrinterPlugin.exitApp): cierra la actividad.
  void exitAppNative().catch(() => undefined)
  try {
    const nav = navigator as unknown as { app?: { exitApp?: () => void } }
    if (nav.app?.exitApp) { nav.app.exitApp(); return true }
  } catch { /* noop */ }
  // Si el plugin nativo existe, confiamos en que cerrará la actividad.
  try {
    const cap = (window as unknown as { Capacitor?: { Plugins?: { Printer?: unknown } } }).Capacitor
    if (cap?.Plugins?.Printer) return true
  } catch { /* noop */ }
  return false
}

export function useBackButton(
  section: Section,
  selectedFolio: number | null,
  setSection: (s: Section) => void,
  setSelectedFolio: (f: number | null) => void,
  notify: (message: string, tone?: ToastTone) => void,
) {
  const stateRef = useRef({ section, selectedFolio })
  stateRef.current = { section, selectedFolio }

  useEffect(() => {
    // Entrada centinela: mantiene historial para que el back del WebView
    // genere popstate en vez de salir de la app sin avisar.
    try { history.pushState({ abcellRoot: true }, '') } catch { /* noop */ }
    const handleBack = () => {
      if (runBackHandlers()) { disarmBackExit(); return }
      const { section: current, selectedFolio: folio } = stateRef.current
      if (folio !== null) { setSelectedFolio(null); disarmBackExit(); return }
      if (current !== 'dashboard') { setSection('dashboard'); disarmBackExit(); return }
      if (backExitArmed) {
        disarmBackExit()
        historyExitRequested = true
        if (tryExitApp()) return
        // Salida desde Android: se quita el historial centinela para que
        // el mismo toque cierre la actividad (ver MainActivity.onKeyDown).
        try {
          while (history.state && (history.state as { abcellRoot?: boolean }).abcellRoot) history.back()
        } catch { /* noop */ }
        return
      }
      backExitArmed = true
      notify('Presiona atrás otra vez para salir de la app.', 'info')
      if (backExitTimer) clearTimeout(backExitTimer)
      backExitTimer = setTimeout(disarmBackExit, 2500)
    }
    const onPop = () => {
      handleBack()
      // Repone la entrada: el próximo atrás también llega como popstate.
      // Si handleBack marcó salida confirmada, no repone (MainActivity cierra).
      if (!historyExitRequested) {
        try { history.pushState({ abcellRoot: true }, '') } catch { /* noop */ }
      } else {
        // La salida falló (el plugin no cerró la actividad): se rearma
        // para que el próximo atrás en Panel vuelva a intentar salir.
        historyExitRequested = false
      }
    }
    globalThis.addEventListener('popstate', onPop)
    return () => {
      globalThis.removeEventListener('popstate', onPop)
      if (backExitTimer) { clearTimeout(backExitTimer); backExitTimer = null }
    }
  }, [setSection, setSelectedFolio, notify])
}

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace debe utilizarse dentro de WorkspaceProvider.')
  return value
}
