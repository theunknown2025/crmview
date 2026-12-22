import { FileDropzone } from '@/components/FileDropzone'

const ACCEPT =
  '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel'

export function ExcelDropzone({
  onFile,
  fileName,
  hint = 'Colonnes attendues : Nom de l’entreprise, ICE, Tél',
  progress = null,
}: {
  onFile: (file: File) => void
  fileName?: string
  hint?: string
  progress?: number | null
}) {
  return (
    <FileDropzone
      onFile={onFile}
      fileName={fileName}
      hint={hint}
      accept={ACCEPT}
      title="Glissez-déposez votre fichier Excel"
      browseHint="ou cliquez pour parcourir · .xlsx / .xls"
      progress={progress}
      progressLabel="Lecture"
    />
  )
}
