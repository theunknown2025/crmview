import { pb } from '@/lib/pocketbase'

export type IceCompanyInfo = {
  nom: string
  status: string
  province: string
  tribunal: string
  activite: string
  forme_juridique: string
}

export type IceVerifyAttempt = {
  source: string
  found: boolean
  error?: string
}

export type IceVerifyResult = {
  ice: string
  found: boolean
  source: string
  company: IceCompanyInfo
  attempts?: IceVerifyAttempt[]
  error?: string
}

type BatchResponse = {
  ok?: boolean
  error?: string
  message?: string
  results?: IceVerifyResult[]
}

function emptyCompany(): IceCompanyInfo {
  return { nom: '', status: '', province: '', tribunal: '', activite: '', forme_juridique: '' }
}

function errorMessage(payload: BatchResponse, status: number) {
  return (
    payload.error ||
    payload.message ||
    `Vérification impossible (${status})`
  )
}

export async function verifyIceBatch(ices: string[]): Promise<IceVerifyResult[]> {
  if (ices.length === 0) return []

  if (!pb.authStore.isValid) {
    throw new Error('Session expirée. Reconnectez-vous.')
  }

  let payload: BatchResponse
  try {
    payload = await pb.send<BatchResponse>('/api/beatriz/ice-verify-batch', {
      method: 'POST',
      body: { ices },
    })
  } catch (err) {
    if (err && typeof err === 'object') {
      const anyErr = err as {
        status?: number
        message?: string
        response?: BatchResponse & { error?: string; message?: string }
        data?: BatchResponse & { error?: string; message?: string }
      }
      const nested = anyErr.response || anyErr.data || {}
      const detail =
        nested.error ||
        nested.message ||
        anyErr.message ||
        errorMessage(nested, anyErr.status || 400)
      throw new Error(detail || 'Vérification impossible')
    }
    throw new Error(err instanceof Error ? err.message : 'Vérification impossible')
  }

  if (payload && payload.ok === false) {
    throw new Error(errorMessage(payload, 400))
  }

  return (payload.results ?? []).map((item) => ({
    ice: item.ice,
    found: Boolean(item.found),
    source: item.source || '',
    company: {
      ...emptyCompany(),
      ...(item.company || {}),
    },
    attempts: item.attempts || [],
    error: item.error || '',
  }))
}

export async function verifyIceList(
  ices: string[],
  options?: {
    batchSize?: number
    onProgress?: (done: number, total: number) => void
  },
): Promise<IceVerifyResult[]> {
  const batchSize = options?.batchSize ?? 3
  const total = ices.length
  const results: IceVerifyResult[] = []

  for (let i = 0; i < ices.length; i += batchSize) {
    const slice = ices.slice(i, i + batchSize)
    const part = await verifyIceBatch(slice)
    results.push(...part)
    options?.onProgress?.(Math.min(total, results.length), total)
  }

  return results
}
