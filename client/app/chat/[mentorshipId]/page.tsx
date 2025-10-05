'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import axios from 'axios'
import { useSocket } from '@/contexts/SocketContext'

interface Message {
  _id?: string
  content: string
  createdAt?: string
  sender?: { firstName?: string; lastName?: string; username?: string; avatar?: string }
  type?: string
  attachments?: Array<{ url: string; originalName: string }>
}

export default function ChatPage() {
  const params = useParams<{ mentorshipId: string }>()
  const mentorshipId = useMemo(() => params?.mentorshipId, [params])
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState<string | null>(null)
  const { socket, isConnected, joinMentorship, leaveMentorship, sendMessage, sendTyping } = useSocket()
  const typingTimeout = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    async function load() {
      if (!mentorshipId) return
      setLoading(true)
      setError(null)
      try {
        const res = await axios.get(`/api/chat/${mentorshipId}/messages?limit=50&page=1`)
        setMessages(res.data.messages || [])
        await axios.post(`/api/chat/${mentorshipId}/read`)
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Failed to load chat')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [mentorshipId])

  // Socket wiring
  useEffect(() => {
    if (!mentorshipId || !socket) return
    joinMentorship(mentorshipId)

    const onNewMessage = (payload: { message: Message; mentorshipId: string }) => {
      if (payload.mentorshipId === mentorshipId) {
        setMessages(prev => [...prev, payload.message])
      }
    }
    const onUserTyping = (p: { username: string; mentorshipId: string }) => {
      if (p.mentorshipId === mentorshipId) setTyping(`${p.username} is typing…`)
    }
    const onUserStoppedTyping = (p: { mentorshipId: string }) => {
      if (p.mentorshipId === mentorshipId) setTyping(null)
    }

    socket.on('new_message', onNewMessage)
    socket.on('user_typing', onUserTyping)
    socket.on('user_stopped_typing', onUserStoppedTyping)

    return () => {
      socket.off('new_message', onNewMessage)
      socket.off('user_typing', onUserTyping)
      socket.off('user_stopped_typing', onUserStoppedTyping)
      leaveMentorship(mentorshipId)
    }
  }, [socket, mentorshipId, joinMentorship, leaveMentorship])

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setInput(e.target.value)
    if (!mentorshipId) return
    if (typingTimeout.current) clearTimeout(typingTimeout.current)
    sendTyping(mentorshipId, true)
    typingTimeout.current = setTimeout(() => sendTyping(mentorshipId, false), 1200)
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!input.trim() || !mentorshipId) return
    try {
      sendMessage(mentorshipId, input.trim(), 'text')
      setInput('')
    } catch (err) {
      // Socket send errors are handled by context listeners
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Chat</h1>
        <span style={{ fontSize: 12, color: isConnected ? '#16a34a' : '#dc2626' }}>{isConnected ? 'Connected' : 'Disconnected'}</span>
      </div>
      {loading && <p>Loading messages…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
            {messages.map((m, idx) => (
              <div key={idx} style={{ padding: 12, border: '1px solid #e5e7eb', borderRadius: 8 }}>
                <div style={{ fontSize: 12, color: '#6b7280' }}>
                  {m.sender?.username || `${m.sender?.firstName || ''} ${m.sender?.lastName || ''}`}
                </div>
                <div>{m.content}</div>
                {m.attachments?.length ? (
                  <ul>
                    {m.attachments.map((a, i) => (
                      <li key={i}><a href={a.url} target="_blank" rel="noreferrer">{a.originalName}</a></li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
          {typing && <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 8 }}>{typing}</div>}
          <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={input}
              onChange={handleInputChange}
              placeholder="Type a message…"
              style={{ flex: 1, padding: 10, border: '1px solid #e5e7eb', borderRadius: 8 }}
            />
            <button type="submit" style={{ padding: '10px 16px' }} disabled={!isConnected || !input.trim()}>
              Send
            </button>
          </form>
        </>
      )}
    </div>
  )
}
