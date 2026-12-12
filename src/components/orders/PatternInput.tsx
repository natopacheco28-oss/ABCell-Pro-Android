import { RotateCcw } from 'lucide-react'
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from '../ui/Button'
import { Field, inputClass } from '../ui/Field'

const POINTS = Array.from({ length: 9 }, (_, i) => ({
  number: i + 1,
  x: 42 + (i % 3) * 78,
  y: 42 + Math.floor(i / 3) * 78,
}))

function parsePattern(value: string): number[] | null {
  const v = value.trim()
  if (!v || v === 'Sin patrón') return []
  if (!/^[1-9](\s*->\s*[1-9])*$/.test(v)) return null
  const values = v.split('->').map((p) => Number(p.trim()))
  return new Set(values).size === values.length ? values : null
}

export function serializePattern(seq: number[]): string {
  return seq.length ? seq.join(' -> ') : 'Sin patrón'
}

interface Props { id: string; value: string; onChange: (v: string) => void; disabled?: boolean }

export function PatternInput({ id, value, onChange, disabled = false }: Props) {
  const parsed = parsePattern(value)
  const [legacy, setLegacy] = useState(parsed === null)
  const [drawing, setDrawing] = useState(false)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const sequence = parsed ?? []

  const pointAt = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return null
    const x = ((e.clientX - rect.left) / rect.width) * 240
    const y = ((e.clientY - rect.top) / rect.height) * 240
    const point = POINTS.find((c) => Math.hypot(c.x - x, c.y - y) <= 28)
    return { x, y, number: point ? point.number : null }
  }

  const begin = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (disabled || e.button !== 0) return
    e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }
    const pos = pointAt(e)
    setDrawing(true)
    setCursor(pos ? { x: pos.x, y: pos.y } : null)
    onChange(serializePattern(pos && pos.number ? [pos.number] : []))
  }
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drawing || disabled) return
    e.preventDefault()
    const pos = pointAt(e)
    if (!pos) return
    setCursor({ x: pos.x, y: pos.y })
    if (pos.number && !sequence.includes(pos.number)) {
      onChange(serializePattern([...sequence, pos.number]))
    }
  }
  const end = (e: ReactPointerEvent<SVGSVGElement>) => {
    try { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* noop */ }
    setDrawing(false)
    setCursor(null)
  }

  if (legacy) {
    return (
      <div className="pattern-legacy">
        <Field id={id} label="Valor de patrón" hint="Se conservará este texto hasta que dibujes un patrón nuevo.">
          <input id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value || 'Sin patrón')} disabled={disabled} />
        </Field>
        <Button icon={RotateCcw} onClick={() => { setLegacy(false); onChange('Sin patrón') }} disabled={disabled}>Dibujar un patrón nuevo</Button>
      </div>
    )
  }

  const polyline = sequence.map((n) => POINTS[n - 1]).filter((p): p is (typeof POINTS)[number] => Boolean(p)).map((p) => `${p.x},${p.y}`).join(' ')
  const lastPoint = sequence.length ? POINTS[(sequence[sequence.length - 1] ?? 1) - 1] : undefined

  return (
    <div className="pattern-editor">
      <svg
        ref={svgRef} id={id} className="pattern-svg" viewBox="0 0 240 240" role="img"
        aria-label={`Patrón de desbloqueo: ${value || 'Sin patrón'}`}
        onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        onLostPointerCapture={() => { setDrawing(false); setCursor(null) }}
      >
        <rect x="1" y="1" width="238" height="238" rx="18" className="pattern-background" />
        {sequence.length > 1 ? <polyline points={polyline} className="pattern-line" /> : null}
        {drawing && cursor && lastPoint ? <line x1={lastPoint.x} y1={lastPoint.y} x2={cursor.x} y2={cursor.y} className="pattern-line-live" /> : null}
        {POINTS.map((point) => {
          const selected = sequence.includes(point.number)
          return (
            <g key={point.number} className={selected ? 'pattern-point selected' : 'pattern-point'}>
              <circle cx={point.x} cy={point.y} r={selected ? 17 : 13} />
              <circle cx={point.x} cy={point.y} r={selected ? 10 : 4} className="pattern-point-core" />
              {selected ? <text x={point.x} y={point.y - 23} textAnchor="middle">{point.number}</text> : null}
            </g>
          )
        })}
      </svg>
      <div className="pattern-details">
        <p>Desliza sobre los puntos con el dedo. Cada punto se usa una sola vez.</p>
        <output htmlFor={id} className="pattern-value pattern-value-short">{value || 'Sin patrón'}</output>
        {sequence.length ? <small className="muted-text">{sequence.length} punto{sequence.length === 1 ? '' : 's'} en el patrón.</small> : null}
        <div className="pattern-keyboard" aria-label="Seleccionar puntos">
          {POINTS.map((point) => (
            <button key={point.number} type="button" className={sequence.includes(point.number) ? 'selected' : ''}
              aria-pressed={sequence.includes(point.number)} disabled={disabled || sequence.includes(point.number)}
              onClick={() => onChange(serializePattern([...sequence, point.number]))}>{point.number}</button>
          ))}
        </div>
        <Button icon={RotateCcw} onClick={() => onChange('Sin patrón')} disabled={disabled}>Borrar patrón</Button>
      </div>
    </div>
  )
}
