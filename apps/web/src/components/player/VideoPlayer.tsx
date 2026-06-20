"use client"

import { useEffect, useRef, useCallback } from "react"
import Hls from "hls.js"

interface Props {
  src:       string
  onTimeUpdate?: (seconds: number) => void
  seekTo?:   number | null
}

export function VideoPlayer({ src, onTimeUpdate, seekTo }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const hlsRef   = useRef<Hls | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (Hls.isSupported()) {
      const hls = new Hls({ startLevel: -1 })
      hlsRef.current = hls
      hls.loadSource(src)
      hls.attachMedia(video)
      return () => { hls.destroy(); hlsRef.current = null }
    }

    // Safari suporta HLS nativamente
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src
    }
  }, [src])

  // Seek externo (vindo do click no timestamp de um comentário)
  useEffect(() => {
    if (seekTo == null) return
    const video = videoRef.current
    if (!video) return
    video.currentTime = seekTo
    video.play().catch(() => {})
  }, [seekTo])

  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) onTimeUpdate?.(videoRef.current.currentTime)
  }, [onTimeUpdate])

  return (
    <video
      ref={videoRef}
      controls
      playsInline
      onTimeUpdate={handleTimeUpdate}
      className="w-full rounded-xl bg-black aspect-video"
    />
  )
}
