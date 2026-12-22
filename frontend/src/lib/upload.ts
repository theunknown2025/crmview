import { pb } from '@/lib/pocketbase'

function readError(payload: unknown, status: number): string {
  if (!payload || typeof payload !== 'object') {
    return `Échec du téléversement (${status})`
  }
  const body = payload as {
    message?: string
    data?: Record<string, { message?: string } | string>
  }
  if (body.data) {
    for (const value of Object.values(body.data)) {
      if (typeof value === 'string' && value) return value
      if (value && typeof value === 'object' && value.message) return value.message
    }
  }
  return body.message || `Échec du téléversement (${status})`
}

/** Creates a PocketBase record and reports byte-level upload progress (0–100). */
export function createRecordWithProgress<T>(
  collection: string,
  body: FormData,
  onProgress: (percent: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', pb.buildURL(`/api/collections/${encodeURIComponent(collection)}/records`))
    xhr.setRequestHeader('Accept-Language', pb.lang || 'en-US')
    if (pb.authStore.token) {
      xhr.setRequestHeader('Authorization', pb.authStore.token)
    }

    let last = -1
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return
      const percent = Math.min(99, Math.round((event.loaded / event.total) * 100))
      if (percent === last) return
      last = percent
      onProgress(percent)
    }

    xhr.onload = () => {
      let payload: unknown = {}
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : {}
      } catch {
        payload = { message: xhr.responseText }
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100)
        resolve(payload as T)
        return
      }
      reject(new Error(readError(payload, xhr.status)))
    }
    xhr.onerror = () => reject(new Error('Le téléversement a échoué. Vérifiez la connexion.'))
    xhr.onabort = () => reject(new Error('Téléversement annulé.'))
    xhr.send(body)
  })
}

export function pause(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}
