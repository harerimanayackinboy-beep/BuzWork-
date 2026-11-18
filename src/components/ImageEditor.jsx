import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'

const DISPLAY_MAX = 320 // ingano ifoto igaragara kuri ecran (CSS px)
const MIN_BOX = 40 // ingano ntoya cane y'agasanduku ko gukata
const OUT_MAX = 1400 // ingano ntarengwa y'ifoto nyuma yo gukatwa (px)

function fullBox(dispW, dispH) {
  return { x: 0, y: 0, w: dispW, h: dispH }
}

// Ishusho itumbuzwa (rotate) hamwe no gukata uko ushaka (freeform crop,
// nk'uko bimeze mu "Gallery" ya terefone)
export default function ImageEditor({ file, onCancel, onSave }) {
  const t = useT()
  const [src, setSrc] = useState(null)
  const [natural, setNatural] = useState(null) // {w,h}
  const [box, setBox] = useState(null) // {x,y,w,h} mu bipimo bigaragara (display px)
  const dragRef = useRef(null)
  const imgRef = useRef(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const scale = natural ? Math.min(DISPLAY_MAX / natural.w, DISPLAY_MAX / natural.h, 1) : 1
  const dispW = natural ? Math.round(natural.w * scale) : 0
  const dispH = natural ? Math.round(natural.h * scale) : 0

  function onImgLoad(e) {
    const w = e.target.naturalWidth, h = e.target.naturalHeight
    setNatural({ w, h })
    const s = Math.min(DISPLAY_MAX / w, DISPLAY_MAX / h, 1)
    setBox(fullBox(Math.round(w * s), Math.round(h * s)))
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(v, hi)) }

  function applyDrag(mode, start, dx, dy) {
    let { x, y, w, h } = start
    if (mode === 'move') {
      x = clamp(x + dx, 0, dispW - w)
      y = clamp(y + dy, 0, dispH - h)
      return { x, y, w, h }
    }
    if (mode.includes('l')) {
      const nx = clamp(x + dx, 0, x + w - MIN_BOX)
      w = w + (x - nx)
      x = nx
    }
    if (mode.includes('r')) {
      w = clamp(w + dx, MIN_BOX, dispW - x)
    }
    if (mode.includes('t')) {
      const ny = clamp(y + dy, 0, y + h - MIN_BOX)
      h = h + (y - ny)
      y = ny
    }
    if (mode.includes('b')) {
      h = clamp(h + dy, MIN_BOX, dispH - y)
    }
    return { x, y, w, h }
  }

  function startDrag(mode, e) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, startBox: box }
  }
  function moveDrag(e) {
    if (!dragRef.current) return
    const { mode, startX, startY, startBox } = dragRef.current
    setBox(applyDrag(mode, startBox, e.clientX - startX, e.clientY - startY))
  }
  function endDrag() { dragRef.current = null }

  async function rotate() {
    const img = imgRef.current
    const canvas = document.createElement('canvas')
    canvas.width = natural.h
    canvas.height = natural.w
    const ctx = canvas.getContext('2d')
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate(Math.PI / 2)
    ctx.drawImage(img, -natural.w / 2, -natural.h / 2)
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92))
    const url = URL.createObjectURL(blob)
    setSrc((old) => { URL.revokeObjectURL(old); return url })
    setNatural(null)
    setBox(null)
  }

  function save() {
    const img = imgRef.current
    const f = natural.w / dispW
    const sx = box.x * f, sy = box.y * f, sw = box.w * f, sh = box.h * f
    const outScale = Math.min(1, OUT_MAX / Math.max(sw, sh))
    const outW = Math.round(sw * outScale), outH = Math.round(sh * outScale)
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH)
    canvas.toBlob((blob) => {
      const edited = new File([blob], file.name.replace(/\.\w+$/, '') + '-edited.jpg', { type: 'image/jpeg' })
      onSave(edited)
    }, 'image/jpeg', 0.92)
  }

  const handles = ['tl', 'tr', 'bl', 'br']

  return (
    <div className="sheet-overlay" style={{ alignItems: 'center' }}>
      <div className="sheet" style={{ borderRadius: 18, alignItems: 'center', maxWidth: 360 }}>
        <h2 className="center" style={{ fontSize: 16 }}>{t('new.editPhotoTitle')}</h2>

        <div className="img-editor-frame" style={{ width: dispW || DISPLAY_MAX, height: dispH || DISPLAY_MAX }}>
          <img
            ref={imgRef}
            src={src}
            alt=""
            onLoad={onImgLoad}
            draggable={false}
            style={{ width: dispW, height: dispH, display: 'block' }}
          />
          {box && (
            <div
              className="crop-box"
              style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
              onPointerDown={(e) => startDrag('move', e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <i className="grid-line v" style={{ left: '33.33%' }} />
              <i className="grid-line v" style={{ left: '66.66%' }} />
              <i className="grid-line h" style={{ top: '33.33%' }} />
              <i className="grid-line h" style={{ top: '66.66%' }} />
              {handles.map((h) => (
                <span
                  key={h}
                  className={`crop-handle ${h}`}
                  onPointerDown={(e) => startDrag(h, e)}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                />
              ))}
            </div>
          )}
        </div>

        <p className="muted small center">{t('new.editPhotoHint')}</p>
        <div className="row">
          <button type="button" className="btn ghost small" onClick={rotate} disabled={!natural}>↻ {t('new.rotate')}</button>
          <button type="button" className="btn ghost small" onClick={onCancel}>{t('new.cropCancel')}</button>
          <button type="button" className="btn small" onClick={save} disabled={!box}>{t('new.cropSave')}</button>
        </div>
      </div>
    </div>
  )
}
