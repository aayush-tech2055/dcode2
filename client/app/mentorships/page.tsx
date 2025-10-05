'use client'

import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import Link from 'next/link'

interface MentorshipItem {
  _id: string
  status: 'pending' | 'active' | 'completed' | 'cancelled' | 'paused'
  title?: string
  mentor: { _id: string; username: string; firstName?: string; lastName?: string; avatar?: string }
  mentee: { _id: string; username: string; firstName?: string; lastName?: string; avatar?: string }
  createdAt?: string
  updatedAt?: string
}

export default function MyMentorshipsPage() {
  const [items, setItems] = useState<MentorshipItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string>('')
  const [role, setRole] = useState<string>('')

  const query = useMemo(() => {
    const q: Record<string, string> = {}
    if (status) q.status = status
    if (role) q.role = role
    return q
  }, [status, role])

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const qs = new URLSearchParams(query).toString()
        const url = qs ? `/api/users/mentorships?${qs}` : '/api/users/mentorships'
        const res = await axios.get(url)
        setItems(res.data.mentorships || [])
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Failed to load mentorships')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [query])

  return (
    <div style={{ maxWidth: 1000, margin: '24px auto', padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1>My Mentorships</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option value=''>All statuses</option>
            <option value='pending'>Pending</option>
            <option value='active'>Active</option>
            <option value='paused'>Paused</option>
            <option value='completed'>Completed</option>
            <option value='cancelled'>Cancelled</option>
          </select>
          <select value={role} onChange={e => setRole(e.target.value)}>
            <option value=''>Mentor & Mentee</option>
            <option value='mentor'>Mentor</option>
            <option value='mentee'>Mentee</option>
          </select>
        </div>
      </div>
      {loading && <p>Loading…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && (
        <div style={{ display: 'grid', gap: 12 }}>
          {items.map(m => (
            <div key={m._id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{m.title || 'Mentorship'}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Status: {m.status}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link href={`/chat/${m._id}`} style={{ textDecoration: 'underline' }}>Open Chat</Link>
                  <Link href={`/sessions/${m._id}`} style={{ textDecoration: 'underline' }}>Schedule Session</Link>
                </div>
              </div>
              <div style={{ fontSize: 14 }}>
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
