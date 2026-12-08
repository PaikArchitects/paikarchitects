'use client'

import { useEffect, useRef } from 'react'

export type CoverImageStatus = 'ready' | 'failed'

interface CoverLayerProps {
  src: string
  visible: boolean
  onStatus?: (src: string, status: CoverImageStatus) => void
  fade?: boolean
}

// 트랙의 실제 이미지가 준비 상태를 알린다. 확대 레이어도 같은 URL과 상태를 사용한다.
export function GridCoverImage({ src, visible, onStatus, fade = false }: CoverLayerProps) {
  const ref = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const img = ref.current
    if (!img || !onStatus) return
    let active = true
    const finish = (status: CoverImageStatus) => { if (active) onStatus(src, status) }
    const failed = () => finish('failed')
    const loaded = () => {
      if (!img.naturalWidth) return failed()
      if (typeof img.decode !== 'function') return finish('ready')
      img.decode().then(() => finish('ready'), failed)
    }
    if (img.complete) loaded()
    else {
      img.addEventListener('load', loaded)
      img.addEventListener('error', failed)
    }
    return () => {
      active = false
      img.removeEventListener('load', loaded)
      img.removeEventListener('error', failed)
    }
  }, [src, onStatus])

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={ref} src={src} alt="" draggable={false} decoding="async" style={{
      position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
      opacity: visible ? 1 : 0,
      transition: fade ? 'opacity 120ms ease-out' : undefined,
      pointerEvents: 'none',
    }} />
  )
}
