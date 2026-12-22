import { useEffect, useRef, useState, type DragEvent } from 'react'

function matchesAccept(file: File, accept: string) {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
  if (tokens.length === 0) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token)
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1))
    return type === token
  })
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  const [width, setWidth] = useState(0)
  const shown = Math.max(0, Math.min(100, Math.round(value)))

  useEffect(() => {
    const id = requestAnimationFrame(() => setWidth(shown))
    return () => cancelAnimationFrame(id)
  }, [shown])

  return (
    <div className="dropzone-progress">
      <div
        className="dropzone-progress-track"
        role="progressbar"
        aria-valuenow={shown}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={`dropzone-progress-bar ${shown >= 100 ? 'is-complete' : ''}`}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="dropzone-progress-label">
        {shown >= 100 ? 'Terminé' : `${label} · ${shown}%`}
      </span>
    </div>
  )
}

export function FileDropzone({
  onFile,
  accept,
  fileName,
  hint,
  title = 'Glissez-déposez votre fichier',
  browseHint = 'ou cliquez pour parcourir',
  progress = null,
  progressLabel = 'Téléversement',
  disabled = false,
}: {
  onFile: (file: File) => void
  accept?: string
  fileName?: string
  hint?: string
  title?: string
  browseHint?: string
  progress?: number | null
  progressLabel?: string
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [reject, setReject] = useState('')
  const [picked, setPicked] = useState<File | null>(null)
  const busy = disabled || progress != null

  useEffect(() => {
    if (!fileName) setPicked(null)
  }, [fileName])

  function handleFiles(files: FileList | null) {
    const file = files?.[0]
    if (!file || busy) return
    if (accept && !matchesAccept(file, accept)) {
      setReject('Ce type de fichier n’est pas accepté.')
      return
    }
    setReject('')
    setPicked(file)
    onFile(file)
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    if (busy) return
    handleFiles(e.dataTransfer.files)
  }

  const shownName = picked?.name || fileName
  const shownSize = picked ? formatSize(picked.size) : ''

  return (
    <div
      className={`dropzone ${dragging ? 'dragging' : ''} ${shownName && progress == null ? 'has-file' : ''} ${busy ? 'is-busy' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault()
        if (!busy) setDragging(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (busy) return
        e.dataTransfer.dropEffect = 'copy'
        setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        if (e.currentTarget.contains(e.relatedTarget as Node)) return
        setDragging(false)
      }}
      onDrop={onDrop}
      onClick={() => {
        if (busy) return
        inputRef.current?.click()
      }}
      role="button"
      tabIndex={busy ? -1 : 0}
      aria-disabled={busy}
      aria-busy={progress != null}
      onKeyDown={(e) => {
        if (busy) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        disabled={busy}
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
        onClick={(e) => e.stopPropagation()}
      />
      <div className="dropzone-icon" aria-hidden>
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 16V4m0 0l-4 4m4-4l4 4M4 16.5V18a2 2 0 002 2h12a2 2 0 002-2v-1.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {dragging ? (
        <strong className="dropzone-title">Déposez le fichier ici</strong>
      ) : shownName ? (
        <>
          <strong className="dropzone-title">{shownName}</strong>
          {progress == null ? (
            <span className="dropzone-hint">
              {shownSize ? `${shownSize} · ` : ''}Déposez un autre fichier pour remplacer
            </span>
          ) : null}
        </>
      ) : (
        <>
          <strong className="dropzone-title">{title}</strong>
          <span className="dropzone-hint">{browseHint}</span>
        </>
      )}
      {progress != null ? <ProgressBar value={progress} label={progressLabel} /> : null}
      {reject ? (
        <span className="dropzone-reject" role="alert">
          {reject}
        </span>
      ) : hint ? (
        <span className="dropzone-meta">{hint}</span>
      ) : null}
    </div>
  )
}
