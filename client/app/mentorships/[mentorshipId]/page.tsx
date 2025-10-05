'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import axios from 'axios'
import { useAuth } from '@/contexts/AuthContext'

interface MentorshipDetails {
  _id: string
  title?: string
  status: string
  mentor: { _id: string; username?: string; firstName?: string; lastName?: string; avatar?: string }
  mentee: { _id: string; username?: string; firstName?: string; lastName?: string; avatar?: string }
  goals?: Array<{ title: string; description?: string; completed?: boolean }>
  sessions?: Array<{ _id: string; scheduledAt: string; status: string; duration: number; notes?: string }>
  resources?: Array<{ title: string; type: string; url?: string; description?: string }>
  createdAt?: string
  updatedAt?: string
}

export default function MentorshipDetailsPage() {
  const { user } = useAuth()
  const params = useParams<{ mentorshipId: string }>()
  const mentorshipId = params?.mentorshipId
  const [data, setData] = useState<MentorshipDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      if (!user || !mentorshipId) return
      setLoading(true)
      setError(null)
      try {
        const res = await axios.get(`/api/mentorships/${mentorshipId}`)
        setData(res.data.mentorship)
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Failed to load mentorship')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user, mentorshipId])

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Please log in to view mentorship</h2>
          <Link href="/login" className="mt-4 inline-block btn-primary">Sign In</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 1000, margin: '24px auto', padding: 16 }}>
      {loading && <p>Loading…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && data && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h1 style={{ fontWeight: 700, fontSize: 24 }}>{data.title || 'Mentorship'}</h1>
              <div style={{ fontSize: 12, color: '#6b7280' }}>Status: {data.status}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link href={`/chat/${data._id}`} className="text-primary-600 hover:text-primary-500">Open Chat</Link>
              <Link href={`/sessions/${data._id}`} className="text-primary-600 hover:text-primary-500">Sessions</Link>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <section>
              <h2 style={{ fontWeight: 600, marginBottom: 8 }}>Participants</h2>
              <div style={{ display: 'flex', gap: 24 }}>
                <div>
                  <div><b>Mentor:</b> {data.mentor.username || `${data.mentor.firstName || ''} ${data.mentor.lastName || ''}`}</div>
                </div>
                <div>
                  <div><b>Mentee:</b> {data.mentee.username || `${data.mentee.firstName || ''} ${data.mentee.lastName || ''}`}</div>
                </div>
              </div>
            </section>

            <section>
              <h2 style={{ fontWeight: 600, marginBottom: 8 }}>Goals</h2>
              {!data.goals?.length && <p>No goals added yet.</p>}
              {!!data.goals?.length && (
                <ul style={{ padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                  {data.goals.map((g, i) => (
                    <li key={i} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
                      <div style={{ fontWeight: 600 }}>{g.title}</div>
                      {g.description && <div style={{ fontSize: 14, marginTop: 4 }}>{g.description}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 style={{ fontWeight: 600, marginBottom: 8 }}>Recent Sessions</h2>
              {!data.sessions?.length && <p>No sessions yet.</p>}
              {!!data.sessions?.length && (
                <ul style={{ padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                  {data.sessions.slice(0, 5).map(s => (
                    <li key={s._id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
                      <div><b>Status:</b> {s.status}</div>
                      <div><b>When:</b> {new Date(s.scheduledAt).toLocaleString()}</div>
                      <div><b>Duration:</b> {s.duration} min</div>
                      {s.notes && <div><b>Notes:</b> {s.notes}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}