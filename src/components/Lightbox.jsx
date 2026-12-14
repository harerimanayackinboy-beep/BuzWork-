import { useRef, useState, useEffect } from 'react'

// Ifoto nini: pinch (intoki zibiri) yo gukuza/kugabanya, double-tap, no gukurura iyo yakuze.
export default function Lightbox({ url, onClose }) {
  const [tf, setTf] = useState({ s: 1, x: 0, y: 0 })
  const pts = useRef(new Map())
  const start = useRef(null)
  const lastTap = useRef(0)
  const moved = useRef(false)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const clamp = (s) => Math.min(5, Math.max(1, s))
  const dist = () => {
    const [a, b] = [...pts.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  function down(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved.current = false
    start.current = { d: pts.current.size === 2 ? dist() : 0, tf, x: e.clientX, y: e.clientY }
  }
  function move(e) {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const st = start.current
    if (!st) return
    if (pts.current.size === 2) {
      if (!st.d) { start.current = { d: dist(), tf, x: e.clientX, y: e.clientY }; return }
      moved.current = true
      const s = clamp(st.tf.s * (dist() / st.d))
      setTf({ s, x: s === 1 ? 0 : st.tf.x, y: s === 1 ? 0 : st.tf.y })
    } else if (tf.s > 1) {
      const dx = e.clientX - st.x, dy = e.clientY - st.y
      if (Math.abs(dx) + Math.abs(dy) > 3) moved.current = true
      setTf({ s: st.tf.s, x: st.tf.x + dx, y: st.tf.y + dy })
    } else if (Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y) > 8) {
      moved.current = true
    }
  }
  function up(e) {
    pts.current.delete(e.pointerId)
    if (pts.current.size === 0) {
      if (!moved.current) {
        const now = Date.now()
        if (now - lastTap.current < 300) {
          setTf((c) => (c.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }))
          lastTap.current = 0
        } else {
          lastTap.current = now
          setTimeout(() => {
            if (lastTap.current && Date.now() - lastTap.current >= 290) {
              lastTap.current = 0
              if (tf.s === 1) onClose()
            }
          }, 300)
        }
      }
      start.current = null
    } else {
      start.current = { d: 0, tf, x: [...pts.current.values()][0].x, y: [...pts.current.values()][0].y }
    }
  }
  function wheel(e) {
    setTf((c) => {
      const s = clamp(c.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))
      return { s, x: s === 1 ? 0 : c.x, y: s === 1 ? 0 : c.y }
    })
  }

  return (
    <div className="lightbox" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
      <button className="lightbox-x" aria-label="Close" onClick={(e) => { e.stopPropagation(); onClose() }} onPointerDown={(e) => e.stopPropagation()}>×</button>
      <img
        src={url}
        alt=""
        draggable={false}
        style={{ transform: `translate(${tf.x}px, ${tf.y}px) scale(${tf.s})` }}
      />
    </div>
  )
}
