import { useCallback, useEffect, useState } from 'react'
import { errorMessage, type AppBootstrap, type Session, type ThemeName } from '../shared/api'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { WorkspaceProvider, type SessionInfo } from '../context/WorkspaceContext'
import { LoginScreen } from '../screens/LoginScreen'
import { mobileApi } from './storage'
import logo from '../assets/abcell-icon.png'

function savedTheme(): ThemeName | null {
  try {
    const v = localStorage.getItem('abcell-theme')
    return v === 'dark' || v === 'light' ? v : null
  } catch { return null }
}

export function AppMobile() {
  const [bootstrap, setBootstrap] = useState<AppBootstrap | null>(null)
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [theme, setTheme] = useState<ThemeName>(() => savedTheme() ?? 'dark')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const data = await mobileApi.bootstrap()
      setBootstrap(data)
      setSession(data.session ? { user: data.session.user, role: data.session.role } : null)
      setTheme(savedTheme() ?? data.theme)
    } catch (reason) { setError(errorMessage(reason)) } finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try { localStorage.setItem('abcell-theme', theme) } catch { /* noop */ }
  }, [theme])

  const changeTheme = useCallback(async (next: ThemeName) => {
    setTheme(next)
    try { localStorage.setItem('abcell-theme', next) } catch { /* noop */ }
    const current = await mobileApi.getConfig()
    await mobileApi.updateConfig({ ...current, theme: next })
  }, [])

  const logout = useCallback(async () => {
    try { await mobileApi.logout() } finally { setSession(null) }
  }, [])

  const handleLogin = useCallback((s: Session) => setSession({ user: s.user, role: s.role }), [])
  const handleSessionChange = useCallback((s: SessionInfo) => setSession(s), [])

  if (loading) return <main className="app-loading"><img src={logo} alt="ABCell Móvil" /><div className="loading-line" /><p>Preparando el espacio de trabajo…</p></main>
  if (error || !bootstrap) return (
    <main className="app-loading">
      <img src={logo} alt="ABCell Móvil" /><h1>No se pudo iniciar ABCell Móvil</h1><p>{error || 'No se pudo abrir el almacenamiento local.'}</p>
      <Button variant="primary" onClick={() => void load()}>Reintentar</Button>
    </main>
  )

  return (
    <WorkspaceProvider theme={theme} onThemeChange={changeTheme} session={session ?? { user: '', role: 'user' }} onSessionChange={handleSessionChange}>
      {session ? <AppShell onLogout={() => void logout()} /> : <LoginScreen onLogin={handleLogin} />}
    </WorkspaceProvider>
  )
}
