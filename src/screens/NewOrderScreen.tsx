import { OrderForm } from '../components/orders/OrderForm'
import { PageHeader } from '../components/ui/Page'
import { useWorkspace } from '../context/WorkspaceContext'

export function NewOrderScreen() {
  const { navigate, selectOrder } = useWorkspace()
  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Nueva orden" description="Completa los datos del cliente, el equipo y los importes." />
      <OrderForm
        order={null}
        onCancel={null}
        onSaved={(saved) => { selectOrder(saved.folio); navigate('orders') }}
      />
    </div>
  )
}
