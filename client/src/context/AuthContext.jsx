import { useEffect, useState } from 'react'
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  signup as signupRequest,
} from '../services/authApi.js'
import { setUnauthorizedHandler } from '../services/apiClient.js'
import { AuthContext } from './authContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('checking')
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      setStatus('unauthenticated')
    })

    let isMounted = true

    async function restoreAuthentication() {
      try {
        const result = await getCurrentUser()
        if (!result.data?.user) {
          throw new Error('The server returned an invalid sign-in response.')
        }
        if (isMounted) {
          setUser(result.data.user)
          setStatus('authenticated')
        }
      } catch (error) {
        if (!isMounted) return

        if (error.status === 401) {
          setUser(null)
          setStatus('unauthenticated')
        } else {
          setAuthError(error.message || 'Could not restore your sign-in.')
          setStatus('error')
        }
      }
    }

    restoreAuthentication()

    return () => {
      isMounted = false
      setUnauthorizedHandler(undefined)
    }
  }, [])

  async function establishAuthentication(request) {
    setAuthError('')
    const result = await request()
    const authenticatedUser = result.data?.user

    if (!authenticatedUser) {
      throw new Error('The server did not return your account details.')
    }

    setUser(authenticatedUser)
    setStatus('authenticated')
    return authenticatedUser
  }

  async function signIn(credentials) {
    return establishAuthentication(() => loginRequest(credentials))
  }

  async function signUp(credentials) {
    return establishAuthentication(() => signupRequest(credentials))
  }

  async function signOut() {
    setAuthError('')
    try {
      await logoutRequest()
      setUser(null)
      setStatus('unauthenticated')
    } catch (error) {
      setAuthError(error.message || 'Could not log out.')
      throw error
    }
  }

  async function retryAuthentication() {
    setAuthError('')
    setStatus('checking')
    try {
      const result = await getCurrentUser()
      if (!result.data?.user) {
        throw new Error('The server returned an invalid sign-in response.')
      }
      setUser(result.data.user)
      setStatus('authenticated')
    } catch (error) {
      if (error.status === 401) {
        setUser(null)
        setStatus('unauthenticated')
        return
      }
      setAuthError(error.message || 'Could not restore your sign-in.')
      setStatus('error')
    }
  }

  const value = {
    user,
    status,
    authError,
    signIn,
    signUp,
    signOut,
    retryAuthentication,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
