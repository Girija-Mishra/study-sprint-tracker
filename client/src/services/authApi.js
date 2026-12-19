import { apiRequest } from './apiClient.js'

export function getCurrentUser() {
  return apiRequest('/auth/me')
}

export function signup(credentials) {
  return apiRequest('/auth/signup', {
    method: 'POST',
    body: credentials,
  })
}

export function login(credentials) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: credentials,
  })
}

export function logout() {
  return apiRequest('/auth/logout', {
    method: 'POST',
  })
}
