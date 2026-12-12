// Pila de acciones para el botón atrás del teléfono.
// Cada ventana abierta (modal, detalle de orden) registra su acción aquí.
// El botón atrás ejecuta primero la acción de la ventana más reciente.

export type BackHandler = () => boolean

interface Entry {
  id: number
  handler: BackHandler
}

const stack: Entry[] = []
let nextId = 1

export function pushBackHandler(handler: BackHandler): () => void {
  const entry: Entry = { id: nextId++, handler }
  stack.push(entry)
  return () => {
    const index = stack.findIndex((e) => e.id === entry.id)
    if (index >= 0) stack.splice(index, 1)
  }
}

// Ejecuta la acción más reciente que acepte el botón atrás.
// Devuelve true si alguna ventana consumió el toque.
export function runBackHandlers(): boolean {
  for (let i = stack.length - 1; i >= 0; i--) {
    const entry = stack[i]
    if (!entry) continue
    let consumed = false
    try {
      consumed = entry.handler()
    } catch {
      consumed = false
    }
    if (consumed) return true
  }
  return false
}
