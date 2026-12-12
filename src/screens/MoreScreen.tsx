import { BarChart3, Boxes, ClipboardList, Cog, NotebookPen, PackageSearch, Printer, Sparkles, UsersRound, WalletCards, Wrench } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext'
import type { Section } from '../context/WorkspaceContext'
import { Card, PageHeader } from '../components/ui/Page'

const ITEMS: { id: Section; label: string; desc: string; icon: LucideIcon }[] = [
  { id: 'catalog', label: 'Catálogo', desc: 'Servicios y ubicaciones', icon: PackageSearch },
  { id: 'services', label: 'Servicios', desc: 'Precios rápidos', icon: Wrench },
  { id: 'clients', label: 'Clientes', desc: 'Historial por cliente', icon: UsersRound },
  { id: 'notes', label: 'Notas', desc: 'Guardar e imprimir', icon: NotebookPen },
  { id: 'printers', label: 'Impresoras', desc: 'Bluetooth 58/80 mm', icon: Printer },
  { id: 'inventory', label: 'Inventario', desc: 'Productos y stock', icon: Boxes },
  { id: 'cash', label: 'Caja', desc: 'Pagos y reportes', icon: WalletCards },
  { id: 'settings', label: 'Configuración', desc: 'Negocio, logo, usuarios', icon: Cog },
  { id: 'orders', label: 'Órdenes', desc: 'Todas las órdenes', icon: ClipboardList },
]

export function MoreScreen() {
  const { navigate } = useWorkspace()
  return (
    <div className="page">
      <PageHeader eyebrow="ABCell Móvil" title="Más" description="Todas las secciones del taller en un solo lugar." />
      <Card title="Secciones" description="Toca una opción para abrirla.">
        <div className="more-grid" role="list">
          {ITEMS.map((item) => (
            <button key={item.id} type="button" role="listitem" className="more-cell" onClick={() => navigate(item.id)} aria-label={`${item.label}: ${item.desc}`}>
              <span className="more-cell-icon"><item.icon size={22} aria-hidden="true" /></span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <p className="more-section-label">Acceso rápido</p>
        <div className="more-grid">
          <button type="button" className="more-cell" onClick={() => navigate('dashboard')} aria-label="Panel del taller">
            <span className="more-cell-icon"><BarChart3 size={22} aria-hidden="true" /></span><span>Panel</span>
          </button>
          <button type="button" className="more-cell" onClick={() => navigate('new-order')} aria-label="Crear nueva orden">
            <span className="more-cell-icon"><Sparkles size={22} aria-hidden="true" /></span><span>Nueva orden</span>
          </button>
          <button type="button" className="more-cell" onClick={() => navigate('settings')} aria-label="Configuración y datos demo">
            <span className="more-cell-icon"><Cog size={22} aria-hidden="true" /></span><span>Ajustes</span>
          </button>
        </div>
      </Card>
      <p className="muted-text">Tip: en Configuración puedes cargar datos demo para probar productos, servicios, clientes y notas.</p>
    </div>
  )
}
