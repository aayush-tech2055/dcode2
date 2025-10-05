'use client'

import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'

interface PublicUser {
  _id: string
  username: string
  firstName?: string
  lastName?: string
  avatar?: string
  bio?: string
  role: 'mentee' | 'mentor' | 'both'
  skills?: Array<{ name: string; level?: string }>
}

export default function MenteesPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<PublicUser[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  async function load() {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      params.set('role', 'mentee')
      if (q) params.set('q', q)
      const res = await axios.get(`/api/users/search?${params.toString()}`)
      setItems(res.data.users || [])
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Failed to load mentees')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Please log in to browse mentees</h2>
          <Link href="/login" className="mt-4 inline-block btn-primary">Sign In</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 1000, margin: '24px auto', padding: 16 }}>
      <h1 style={{ fontWeight: 700, fontSize: 24, marginBottom: 12 }}>Browse Mentees</h1>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Search mentees…"
          value={q}
          onChange={e => setQ(e.target.value)}
          style={{ flex: 1, padding: 10, border: '1px solid #e5e7eb', borderRadius: 8 }}
        />
        <button onClick={load} style={{ padding: '10px 16px' }}>Search</button>
      </div>

      {loading && <p>Loading…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && (
        <div style={{ display: 'grid', gap: 12 }}>
          {items.map(u => (
            <div key={u._id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {u.firstName || u.lastName ? `${u.firstName || ''} ${u.lastName || ''}` : u.username}
                  </div>
                  {u.bio && (
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>{u.bio}</div>
                  )}
                  {!!u.skills?.length && (
                    <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {u.skills.slice(0, 6).map((s, i) => (
                        <span key={i} style={{ fontSize: 12, background: '#f3f4f6', padding: '2px 8px', borderRadius: 9999 }}>
                          {s.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {!items.length && <p>No mentees found.</p>}
        </div>
      )}
    </div>
  )
}