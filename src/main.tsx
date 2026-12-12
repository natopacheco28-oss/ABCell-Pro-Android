import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import { Capacitor } from '@capacitor/core'
import { AppMobile } from './mobile/AppMobile'
import './styles.css'
import './mobile.css'

// Botón atrás del teléfono (Android): el WebView genera popstate.
// Aquí se registran los handlers del shell (ver backStack.ts).
// Si nadie consume el toque, el sistema vuelve a Panel y luego sale (ver WorkspaceContext).
void Capacitor
ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppMobile />
  </React.StrictMode>,
)
