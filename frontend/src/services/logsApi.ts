import { apiRequest, getCsrfToken } from './authApi'

export type ExecutionResult = 'PASS' | 'FAIL' | 'ERROR' | 'INCOMPLETE'

export interface TestExecution {
  id: number
  node_name: string
  filename: string
  sha256: string
  file_size_bytes: number
  result: ExecutionResult
  started_at: string
  finished_at: string | null
  duration_seconds: number | null
  uploaded_by_user_id: number
  created_at: string
}

export interface ExecutionsPage {
  items: TestExecution[]
  total: number
  page: number
  page_size: number
}

export interface ExecutionFilters {
  nodeName?: string
  result?: ExecutionResult
}

export async function fetchExecutions(
  page = 1,
  pageSize = 10,
  filters: ExecutionFilters = {},
): Promise<ExecutionsPage> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })

  const nodeName = filters.nodeName?.trim()

  if (nodeName) {
    params.set('node_name', nodeName)
  }

  if (filters.result) {
    params.set('result', filters.result)
  }

  return apiRequest<ExecutionsPage>(`/api/v1/logs?${params.toString()}`, {
    cache: 'no-store',
  })
}

export async function fetchExecutionById(executionId: number): Promise<TestExecution> {
  return apiRequest<TestExecution>(`/api/v1/logs/${executionId}`, {
    cache: 'no-store',
  })
}

export interface LogUploadResponse {
  id: number
  filename: string
  size_bytes: number
  sha256: string
  node_name: string
  result: ExecutionResult
  started_at: string
  finished_at: string | null
  duration_seconds: number | null
  saved: boolean
}

export async function uploadLog(file: File): Promise<LogUploadResponse> {
  const maxFileSize = 20_000_000

  const validFilename = /^[A-Za-z0-9][A-Za-z0-9._-]{0,123}\.(log|txt)$/i

  if (!validFilename.test(file.name)) {
    throw new Error('El archivo debe tener un nombre válido y extensión .log o .txt')
  }

  if (file.size === 0) {
    throw new Error('El archivo está vacío')
  }

  if (file.size > maxFileSize) {
    throw new Error('El archivo supera el límite de 20 MB')
  }

  const csrfToken = await getCsrfToken()

  const formData = new FormData()
  formData.append('file', file)

  return apiRequest<LogUploadResponse>('/api/v1/logs/upload', {
    method: 'POST',
    headers: {
      'X-CSRF-Token': csrfToken,
    },
    body: formData,
  })
}
