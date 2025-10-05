'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import axios from 'axios'

export default function GoogleAuthCallback() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const token = searchParams.get('token')

    if (token) {
      try {
        // Persist token for AuthProvider to pick up
        localStorage.setItem('token', token)
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
        // Redirect to dashboard (or home) after successful auth
        router.replace('/dashboard')
      } catch (e) {
        // If storage fails, send user to login page
        router.replace('/login')
      }
    } else {
      // No token provided, send user to login page
      router.replace('/login')
    }
  }, [router, searchParams])

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <p>Signing you in…</p>
    </div>
  )
}
