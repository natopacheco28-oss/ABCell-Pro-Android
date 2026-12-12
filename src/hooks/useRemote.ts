import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'
import { errorMessage } from '../shared/api'

interface RemoteState<T> {
  data: T | null
  loading: boolean
  error: string
}

/** Consulta IPC con cancelación lógica para no pintar respuestas antiguas. */
export function useRemote<T>(loader: () => Promise<T>, dependencies: DependencyList, initialData: T | null = null) {
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const sequence = useRef(0)
  const [state, setState] = useState<RemoteState<T>>({ data: initialData, loading: true, error: '' })

  const reload = useCallback(async () => {
    const current = ++sequence.current
    setState((previous) => ({ ...previous, loading: true, error: '' }))
    try {
      const data = await loaderRef.current()
      if (current === sequence.current) setState({ data, loading: false, error: '' })
      return data
    } catch (error) {
      if (current === sequence.current) {
        setState((previous) => ({ ...previous, loading: false, error: errorMessage(error) }))
      }
      return null
    }
  }, [])

  useEffect(() => {
    void reload()
    return () => { sequence.current += 1 }
    // Las dependencias pertenecen a la consulta declarada por cada pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...dependencies])

  const setData = useCallback((data: T | null) => {
    setState((previous) => ({ ...previous, data }))
  }, [])

  return { ...state, reload, setData }
}
