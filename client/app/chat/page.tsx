'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import { useAuth } from '@/contexts/AuthContext'

interface MentorshipItem {
  _id: string
  title?: string
  status: 'pending' | 'active' | 'completed' | 'cancelled' | 'paused'
  mentor: { _id: string; username?: string; firstName?: string; lastName?: string }
  mentee: { _id: string; username?: string; firstName?: string; lastName?: string }
}

export default function ChatHubPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<MentorshipItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      if (!user) return
      setLoading(true)
      setError(null)
      try {
        const res = await axios.get('/api/users/mentorships')
        setItems(res.data.mentorships || [])
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Failed to load mentorships')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user])

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Please log in to access chat</h2>
          <Link href="/login" className="mt-4 inline-block btn-primary">Sign In</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', padding: 16 }}>
      <h1 style={{ fontWeight: 700, fontSize: 24, marginBottom: 12 }}>Your Chats</h1>
      {loading && <p>Loading…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && (
        <div style={{ display: 'grid', gap: 12 }}>
          {items.map(m => (
            <div key={m._id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{m.title || 'Mentorship'}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Status: {m.status}</div>
                </div>
                <Link href={`/chat/${m._id}`} className="text-primary-600 hover:text-primary-500">
                  Open Chat
                </Link>
              </div>
              <div style={{ fontSize: 14, marginTop: 8 }}>
                <b>Mentor:</b> {m.mentor.username || `${m.mentor.firstName || ''} ${m.mentor.lastName || ''}`}
                {' · '}
                <b>Mentee:</b> {m.mentee.username || `${m.mentee.firstName || ''} ${m.mentee.lastName || ''}`}
              </div>
            </div>
          ))}
          {!items.length && <p>No mentorships found.</p>}
        </div>
      )}
    </div>
  )
}