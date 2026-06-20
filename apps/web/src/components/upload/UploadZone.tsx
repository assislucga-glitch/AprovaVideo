"use client"

import { useCallback, useState } from "react"
import { useDropzone } from "react-dropzone"
import { Upload, Film, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { videosApi } from "@/lib/api/client"
import { useQueryClient } from "@tanstack/react-query"

interface Props {
  projectId: string
}

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; progress: number; filename: string }
  | { status: "processing"; filename: string }
  | { status: "done"; filename: string }
  | { status: "error"; message: string }

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

export function UploadZone({ projectId }: Props) {
  const qc = useQueryClient()
  const [state, setState] = useState<UploadState>({ status: "idle" })

  const upload = useCallback(
    async (file: File) => {
      setState({ status: "uploading", progress: 0, filename: file.name })
      try {
        const initRes = await videosApi.initUpload({
          projectId,
          filename:      file.name,
          fileSizeBytes: file.size,
          mimeType:      file.type,
        })

        const { presignedUrl, tusEndpoint } = initRes.data.data

        if (presignedUrl) {
          // Upload direto ao S3
          await new Promise<void>((resolve, reject) => {
            const xhr = new XMLHttpRequest()
            xhr.open("PUT", presignedUrl)
            xhr.upload.onprogress = (e) => {
              if (e.lengthComputable) {
                setState({
                  status: "uploading",
                  progress: Math.round((e.loaded / e.total) * 100),
                  filename: file.name,
                })
              }
            }
            xhr.onload  = () => (xhr.status < 400 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)))
            xhr.onerror = () => reject(new Error("Erro de rede"))
            xhr.send(file)
          })
        } else if (tusEndpoint) {
          // TUS upload (chunks tolerantes a falhas) — lazy import para não aumentar bundle
          const { Upload } = await import("tus-js-client")
          await new Promise<void>((resolve, reject) => {
            const tus = new Upload(file, {
              endpoint:    tusEndpoint,
              retryDelays: [0, 1000, 3000, 5000],
              chunkSize:   10 * 1024 * 1024,
              metadata: { filename: file.name, filetype: file.type },
              onProgress: (uploaded, total) => {
                setState({
                  status: "uploading",
                  progress: Math.round((uploaded / total) * 100),
                  filename: file.name,
                })
              },
              onSuccess: () => resolve(),
              onError:   (err) => reject(err),
            })
            tus.start()
          })
        }

        setState({ status: "processing", filename: file.name })
        qc.invalidateQueries({ queryKey: ["project-versions", projectId] })
        qc.invalidateQueries({ queryKey: ["project", projectId] })

        // Poll até o vídeo estar pronto
        const { versionId } = initRes.data.data
        let attempts = 0
        const poll = setInterval(async () => {
          attempts++
          try {
            const ver = await videosApi.getStatus(versionId)
            const s = ver.data.data.status
            if (s === "ready") {
              clearInterval(poll)
              setState({ status: "done", filename: file.name })
              qc.invalidateQueries({ queryKey: ["project-versions", projectId] })
            } else if (s === "failed" || attempts > 60) {
              clearInterval(poll)
              setState({ status: "error", message: "Falha no processamento do vídeo" })
            }
          } catch { clearInterval(poll) }
        }, 5000)
      } catch (err) {
        setState({
          status: "error",
          message: err instanceof Error ? err.message : "Erro no upload",
        })
      }
    },
    [projectId, qc]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept:   { "video/*": [".mp4", ".mov", ".avi", ".mkv", ".webm"] },
    maxFiles: 1,
    disabled: state.status === "uploading" || state.status === "processing",
    onDropAccepted: ([file]) => upload(file),
    onDropRejected: () =>
      setState({ status: "error", message: "Apenas arquivos de vídeo são aceitos" }),
  })

  // ── Estados visuais ──────────────────────────────────────
  if (state.status === "uploading") {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-6">
        <div className="flex items-center gap-3 mb-4">
          <Film size={20} className="text-blue-600 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{state.filename}</p>
            <p className="text-xs text-gray-500">Enviando… {state.progress}%</p>
          </div>
        </div>
        <div className="h-2 bg-blue-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 rounded-full transition-all duration-300"
            style={{ width: `${state.progress}%` }}
          />
        </div>
      </div>
    )
  }

  if (state.status === "processing") {
    return (
      <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-6 flex items-center gap-3">
        <Loader2 size={20} className="text-yellow-600 animate-spin shrink-0" />
        <div>
          <p className="text-sm font-medium text-gray-900">Processando vídeo…</p>
          <p className="text-xs text-gray-500">{state.filename} · Isso pode levar alguns minutos</p>
        </div>
      </div>
    )
  }

  if (state.status === "done") {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <CheckCircle2 size={20} className="text-green-600 shrink-0" />
          <div>
            <p className="text-sm font-medium text-gray-900">Vídeo pronto!</p>
            <p className="text-xs text-gray-500">{state.filename}</p>
          </div>
        </div>
        <button
          onClick={() => setState({ status: "idle" })}
          className="text-xs text-gray-500 hover:text-gray-700 underline"
        >
          Enviar outro
        </button>
      </div>
    )
  }

  if (state.status === "error") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AlertCircle size={20} className="text-red-500 shrink-0" />
          <p className="text-sm text-red-700">{state.message}</p>
        </div>
        <button
          onClick={() => setState({ status: "idle" })}
          className="p-1 text-red-400 hover:text-red-600"
        >
          <X size={16} />
        </button>
      </div>
    )
  }

  // ── Idle drop zone ───────────────────────────────────────
  return (
    <div
      {...getRootProps()}
      className={`rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition
        ${isDragActive
          ? "border-blue-400 bg-blue-50"
          : "border-gray-200 hover:border-blue-300 hover:bg-gray-50"
        }`}
    >
      <input {...getInputProps()} />
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
          <Upload size={22} className="text-blue-600" />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">
            {isDragActive ? "Solte o vídeo aqui" : "Arraste o vídeo ou clique para selecionar"}
          </p>
          <p className="text-xs text-gray-400 mt-1">MP4, MOV, AVI, MKV ou WebM · máx. 2 GB</p>
        </div>
      </div>
    </div>
  )
}
