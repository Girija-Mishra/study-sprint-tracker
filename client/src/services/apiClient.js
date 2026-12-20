
const API_BASE_URL = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/$/, '')

let unauthorizedHandler

export class ApiError extends Error {
  constructor(message, { status, details } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export async function apiRequest(path, options = {}) {
  const {
    body,
    headers = {},
    requireAuthentication = false,
    ...requestOptions
  } = options

  const requestHeaders = { ...headers }

  const requestBody =
    body === undefined
      ? undefined
      : typeof body === 'string'
        ? body
        : JSON.stringify(body)

  if (body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json'
  }

  // Convert network failures into the existing ApiError class.
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...requestOptions,
      credentials: 'include',
      headers: requestHeaders,
      body: requestBody,
    })
  } catch {
    throw new ApiError(
      'Unable to connect to the server. Please check your connection.',
      { status: 0, details: null },
    )
  }

  const result = await response.json().catch(() => null)

  if (!response.ok || result?.success === false) {
    if (response.status === 401 && requireAuthentication) {
      unauthorizedHandler?.()
    }

    throw new ApiError(
      result?.message || `Request failed with status ${response.status}`,
      {
        status: response.status,
        details: result?.data?.errors ?? result?.data,
      },
    )
  }

  return result
}
