import { Eye, EyeOff, LoaderCircle, LockKeyhole, LogIn, ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { errorMessage, type Session } from '../shared/api'
import { mobileApi } from '../mobile/storage'
import { Button } from '../components/ui/Button'
import { Field, inputClass } from '../components/ui/Field'
import { InlineError } from '../components/ui/Feedback'
import logo from '../assets/abcell-icon.png'

interface Props { onLogin: (s: Session) => void }

export function LoginScreen({ onLogin }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const passwordRef = useRef<HTMLInputElement>(null)

  // Al abrir la app, si el usuario marcó «Recordar», su usuario y contraseña ya vienen escritos.
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('abcell_movil_remember_user')
      const savedPass = localStorage.getItem('abcell_movil_remember_pass')
      if (savedUser) setUsername(savedUser)
      if (savedPass) setPassword(savedPass)
      if (savedUser || savedPass) setRemember(true)
    } catch { /* almacenamiento no disponible */ }
  }, [])

  const toggleRemember = (checked: boolean) => {
    setRemember(checked)
    // Al desactivarlo, la contraseña guardada se borra de inmediato.
    if (!checked) {
      try {
        localStorage.removeItem('abcell_movil_remember_user')
        localStorage.removeItem('abcell_movil_remember_pass')
      } catch { /* noop */ }
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) { setError('Escribe tu usuario y contraseña.'); return }
    setLoading(true); setError('')
    try {
      const result = await mobileApi.login(username, password)
      if (!result.ok) throw new Error(result.message)
      try {
        if (remember) {
          localStorage.setItem('abcell_movil_remember_user', username.trim())
          localStorage.setItem('abcell_movil_remember_pass', password)
        } else {
          localStorage.removeItem('abcell_movil_remember_user')
          localStorage.removeItem('abcell_movil_remember_pass')
        }
      } catch { /* noop */ }
      onLogin(result.data)
    } catch (reason) {
      setError(errorMessage(reason))
      passwordRef.current?.focus()
    } finally { setLoading(false) }
  }

  return (
    <main className="login-screen">
      <section className="login-brand-panel" aria-label="Presentación de ABCell Móvil">
        <div className="login-brand-copy">
          <span className="eyebrow">Gestión local del taller</span>
          <h1>Tu taller, en tu teléfono.</h1>
          <p>Órdenes, clientes, inventario y caja en un solo lugar, sin depender de una computadora.</p>
          <div className="login-benefits">
            <span><ShieldCheck size={17} aria-hidden="true" /> Acceso por usuario y contraseña</span>
            <span><LockKeyhole size={17} aria-hidden="true" /> Datos solo en este dispositivo</span>
          </div>
        </div>
        <div className="login-brand-glow" aria-hidden="true" />
      </section>
      <section className="login-form-panel">
        <form className="login-card" onSubmit={(e) => void submit(e)} noValidate>
          <img className="login-logo" src={logo} alt="ABCell Móvil" />
          <div className="login-title"><span className="eyebrow">Bienvenido</span><h2>ABCell Móvil</h2><p>Inicia sesión para abrir el taller.</p></div>
          <Field id="login-username" label="Usuario" required>
            <div className="input-with-icon"><UserRound size={18} aria-hidden="true" /><input id="login-username" className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus disabled={loading} placeholder="Tu usuario" /></div>
          </Field>
          <Field id="login-password" label="Contraseña" required>
            <div className="input-with-icon password-input">
              <LockKeyhole size={18} aria-hidden="true" />
              <input ref={passwordRef} id="login-password" type={showPassword ? 'text' : 'password'} className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" disabled={loading} placeholder="Tu contraseña" />
              <button type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </Field>
          <label className="login-remember"><input type="checkbox" checked={remember} onChange={(e) => toggleRemember(e.target.checked)} disabled={loading} /><span>Recordar usuario y contraseña en este teléfono</span></label>
          <InlineError message={error} />
          <Button type="submit" variant="primary" icon={LogIn} loading={loading} className="login-submit">Entrar al taller</Button>
          {loading ? <p className="login-loading" role="status"><LoaderCircle size={14} className="spin" aria-hidden="true" />Verificando credenciales…</p> : null}
          <footer><small>Acceso protegido por usuario y contraseña. Si no tienes cuenta, pide una a tu administrador.</small></footer>
        </form>
      </section>
    </main>
  )
}
