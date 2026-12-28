import { create } from 'qrcode'
import { useMemo } from 'react'

const MARGIN = 2

export function QrCode({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const { modules } = create(text, { errorCorrectionLevel: 'M' })
    let d = ''
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) {
        if (modules.get(y, x)) d += `M${x + MARGIN} ${y + MARGIN}h1v1h-1z`
      }
    }
    return { size: modules.size + MARGIN * 2, path: d }
  }, [text])

  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="Kod QR do pokoju">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#17120e" />
    </svg>
  )
}
