'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import axios from 'axios'

interface Session {
  _id: string
  scheduledAt: string
  duration: number
  notes?: string
  status: 'scheduled' | 'completed' | 'cancelled' | 'rescheduled'
}

export default function SessionsPage() {
  const params = useParams<{ mentorshipId: string }>()
  const mentorshipId = params?.mentorshipId
  const [sessions, setSessions] = useState<Session[]>([])
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState(60)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function loadMentorship() {
    if (!mentorshipId) return
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get(`/api/mentorships/${mentorshipId}`)
      setSessions(res.data.mentorship?.sessions || [])
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Failed to load sessions')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadMentorship() }, [mentorshipId])

  async function addSession(e: React.FormEvent) {
    e.preventDefault()
    if (!mentorshipId) return
    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      await axios.post(`/api/mentorships/${mentorshipId}/sessions`, {
        scheduledAt,
        duration,
        notes,
      })
      setSuccess('Session scheduled successfully')
      setScheduledAt('')
      setDuration(60)
      setNotes('')
      await loadMentorship()
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Failed to schedule session')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', padding: 16 }}>
      <h1>Sessions</h1>
      {loading && <p>Loading…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {success && <p style={{ color: 'green' }}>{success}</p>}

      <form onSubmit={addSession} style={{ display: 'grid', gap: 8, marginBottom: 24 }}>
        <label>
          Date/Time (ISO):
          <input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} required />
        </label>
        <label>
          Duration (minutes):
          <input type="number" min={15} max={480} value={duration} onChange={e => setDuration(parseInt(e.target.value || '60'))} required />
        </label>
        <label>
          Notes:
          <textarea value={notes} onChange={e => setNotes(e.target.value)} />
        </label>
        <button type="submit">Schedule Session</button>
      </form>

      <h2>Upcoming/Previous Sessions</h2>
      {!sessions.length && <p>No sessions yet.</p>}
      {!!sessions.length && (
        <ul style={{ padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
          {sessions.map(s => (
            <li key={s._id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
              <div><b>Status:</b> {s.status}</div>
              <div><b>When:</b> {new Date(s.scheduledAt).toLocaleString()}</div>
              <div><b>Duration:</b> {s.duration} min</div>
              {s.notes && <div><b>Notes:</b> {s.notes}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
