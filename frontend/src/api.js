const configuredApiRoot = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
const apiHost = configuredApiRoot?.split('/')[0]
const configuredApiUrl = configuredApiRoot
  ? (/^https?:\/\//i.test(configuredApiRoot)
    ? configuredApiRoot
    : `https://${apiHost}${apiHost && !apiHost.includes('.') ? '.onrender.com' : ''}${configuredApiRoot.slice(apiHost?.length ?? 0)}`)
  : ''
const API_ROOT = configuredApiUrl
  ? (configuredApiUrl.endsWith('/api') ? configuredApiUrl : `${configuredApiUrl}/api`)
  : '/api'

export function saveAuthTokens(tokens) {
  sessionStorage.setItem('accessToken', tokens.access)
  sessionStorage.setItem('refreshToken', tokens.refresh)
}

export function clearAuthTokens() {
  sessionStorage.removeItem('accessToken')
  sessionStorage.removeItem('refreshToken')
}

function messageFromPayload(payload) {
  if (typeof payload?.detail === 'string') return payload.detail
  if (typeof payload === 'string') return payload
  if (payload && typeof payload === 'object') {
    for (const value of Object.values(payload)) {
      if (typeof value === 'string') return value
      if (Array.isArray(value) && value.length && typeof value[0] === 'string') return value[0]
    }
  }
  return 'The request could not be completed. Please try again.'
}

async function decodeResponse(response) {
  const payload = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(messageFromPayload(payload))
    error.status = response.status
    throw error
  }
  return payload
}

export async function apiRequest(path, options = {}) {
  const send = (accessToken) => {
    const headers = new Headers(options.headers || {})
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    return fetch(`${API_ROOT}${path}`, { ...options, headers })
  }

  let response = await send(sessionStorage.getItem('accessToken'))
  const isAuthEndpoint = path.startsWith('/auth/login/') ||
    path.startsWith('/auth/register/') ||
    path.startsWith('/auth/token/refresh/')

  if (response.status === 401 && !isAuthEndpoint) {
    const refresh = sessionStorage.getItem('refreshToken')
    if (refresh) {
      const refreshed = await fetch(`${API_ROOT}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      })
      if (refreshed.ok) {
        const tokens = await refreshed.json()
        sessionStorage.setItem('accessToken', tokens.access)
        response = await send(tokens.access)
      } else {
        clearAuthTokens()
        throw new Error('Your session expired. Please sign in again.')
      }
    }
  }

  return decodeResponse(response)
}
