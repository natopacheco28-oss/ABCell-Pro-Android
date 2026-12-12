import { Boxes, ClipboardList, Cog, LogOut, Moon, NotebookPen, PackageSearch, Plus, Printer, SquareStack, Sun, UsersRound, WalletCards, Wrench, BarChart3 } from 'lucide-react'
import { useWorkspace, type Section } from '../../context/WorkspaceContext'
import { CashScreen } from '../../screens/CashScreen'
import { CatalogScreen } from '../../screens/CatalogScreen'
import { ClientsScreen } from '../../screens/ClientsScreen'
import { DashboardScreen } from '../../screens/DashboardScreen'
import { InventoryScreen } from '../../screens/InventoryScreen'
import { MoreScreen } from '../../screens/MoreScreen'
import { NewOrderScreen } from '../../screens/NewOrderScreen'
import { NotesScreen } from '../../screens/NotesScreen'
import { OrdersScreen } from '../../screens/OrdersScreen'
import { PrintersScreen } from '../../screens/PrintersScreen'
import { ServicesScreen } from '../../screens/ServicesScreen'
import { SettingsScreen } from '../../screens/SettingsScreen'
import { SnackbarRegion } from '../ui/Feedback'
import { OrderInspector } from './OrderInspector'
import logo from '../../assets/abcell-icon.png'

const MORE: { id: Section; label: string; icon: typeof BarChart3 }[] = [
  { id: 'catalog', label: 'Catálogo', icon: PackageSearch },
  { id: 'services', label: 'Servicios', icon: Wrench },
  { id: 'clients', label: 'Clientes', icon: UsersRound },
  { id: 'notes', label: 'Notas', icon: NotebookPen },
  { id: 'printers', label: 'Impresoras', icon: Printer },
  { id: 'inventory', label: 'Inventario', icon: Boxes },
  { id: 'cash', label: 'Caja', icon: WalletCards },
  { id: 'settings', label: 'Configuración', icon: Cog },
]
const MAIN: { id: Section; label: string; icon: typeof BarChart3 }[] = [
  { id: 'dashboard', label: 'Panel', icon: BarChart3 },
  { id: 'orders', label: 'Órdenes', icon: ClipboardList },
]

interface Props { onLogout: () => void }

export function AppShell({ onLogout }: Props) {
  const { section, navigate, theme, changeTheme, session, selectedFolio, selectOrder } = useWorkspace()

  const screen = () => {
    switch (section) {
      case 'dashboard': return <DashboardScreen />
      case 'orders': return <OrdersScreen />
      case 'new-order': return <NewOrderScreen />
      case 'more': return <MoreScreen />
      case 'inventory': return <InventoryScreen />
      case 'catalog': return <CatalogScreen />
      case 'services': return <ServicesScreen />
      case 'notes': return <NotesScreen />
      case 'printers': return <PrintersScreen />
      case 'clients': return <ClientsScreen />
      case 'cash': return <CashScreen />
      case 'settings': return <SettingsScreen />
    }
  }

  const isMore = MORE.some((i) => i.id === section)

  const title = section === 'new-order' ? 'Nueva orden' : section === 'more' ? 'Más' : [...MAIN, ...MORE].find((i) => i.id === section)?.label ?? 'ABCell Móvil'
  const moreActive = isMore || section === 'more'

  return (
    <div className="mobile-shell">
      <header className="mobile-topbar">
        <div className="mobile-brand"><img src={logo} alt="ABCell Móvil" /><div><strong>ABCell Móvil</strong><span>{title}</span></div></div>
        <div className="mobile-topbar-actions">
          <button type="button" className="icon-button button-ghost" aria-label={`Cambiar a tema ${theme === 'dark' ? 'claro' : 'oscuro'}`} onClick={() => void changeTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button type="button" className="icon-button button-ghost" aria-label="Cerrar sesión" onClick={onLogout}><LogOut size={18} /></button>
        </div>
      </header>

      <div className="mobile-user-line">
        <span>{session.user} · {session.role === 'admin' ? 'Administrador' : 'Usuario'}</span>
        <span className="mobile-local-note"><Wrench size={13} aria-hidden="true" /> Datos locales</span>
      </div>

      <main id="main-content" className="mobile-main" tabIndex={-1}>{screen()}</main>

      <nav className="mobile-tabbar" aria-label="Navegación principal" style={{ position: 'sticky', bottom: 0 }}>
        {MAIN.map((item) => (
          <button key={item.id} type="button" aria-current={section === item.id ? 'page' : undefined} className={`mobile-tab${section === item.id ? ' active' : ''}`} onClick={() => navigate(item.id)}>
            <item.icon size={21} aria-hidden="true" /><span>{item.label}</span>
          </button>
        ))}
        <button type="button" className={`mobile-tab mobile-tab-primary${section === 'new-order' ? ' active' : ''}`} onClick={() => navigate('new-order')} aria-current={section === 'new-order' ? 'page' : undefined}>
          <span className="mobile-fab"><Plus size={22} aria-hidden="true" /></span><span>Nueva</span>
        </button>
        <button type="button" aria-current={moreActive ? 'page' : undefined} className={`mobile-tab${moreActive ? ' active' : ''}`} onClick={() => navigate('more')}>
          <SquareStack size={21} aria-hidden="true" /><span>Más</span>
        </button>
      </nav>

      {selectedFolio !== null ? <OrderInspector onClose={() => selectOrder(null)} /> : null}
      <SnackbarRegion />
    </div>
  )
}
