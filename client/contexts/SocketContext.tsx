'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuth } from './AuthContext'
import toast from 'react-hot-toast'

interface SocketContextType {
  socket: Socket | null
  isConnected: boolean
  joinMentorship: (mentorshipId: string) => void
  leaveMentorship: (mentorshipId: string) => void
  sendMessage: (mentorshipId: string, content: string, type?: string) => void
  sendTyping: (mentorshipId: string, isTyping: boolean) => void
  reactToMessage: (mentorshipId: string, messageId: string, reaction: string) => void
}

const SocketContext = createContext<SocketContextType | undefined>(undefined)

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const { token, isAuthenticated } = useAuth()

  useEffect(() => {
    if (isAuthenticated && token) {
      const newSocket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
        auth: {
          token
        },
        transports: ['websocket', 'polling']
      })

      newSocket.on('connect', () => {
        console.log('Connected to server')
        setIsConnected(true)
      })

      newSocket.on('disconnect', () => {
        console.log('Disconnected from server')
        setIsConnected(false)
      })

      newSocket.on('connect_error', (error) => {
        console.error('Connection error:', error)
        toast.error('Failed to connect to chat server')
      })

      newSocket.on('error', (error) => {
        console.error('Socket error:', error)
        toast.error(error.message || 'Socket error occurred')
      })

      newSocket.on('notification', (notification) => {
        toast.success(notification.message)
      })

      setSocket(newSocket)

      return () => {
        newSocket.close()
      }
    } else {
      if (socket) {
        socket.close()
        setSocket(null)
        setIsConnected(false)
      }
    }
  }, [isAuthenticated, token])

  const joinMentorship = (mentorshipId: string) => {
    if (socket) {
      socket.emit('join_mentorship', mentorshipId)
    }
  }

  const leaveMentorship = (mentorshipId: string) => {
    if (socket) {
      socket.emit('leave_mentorship', mentorshipId)
    }
  }

  const sendMessage = (mentorshipId: string, content: string, type: string = 'text') => {
    if (socket) {
      socket.emit('send_message', {
        mentorshipId,
        content,
        type
      })
    }
  }

  const sendTyping = (mentorshipId: string, isTyping: boolean) => {
    if (socket) {
      if (isTyping) {
        socket.emit('typing_start', { mentorshipId })
      } else {
        socket.emit('typing_stop', { mentorshipId })
      }
    }
  }

  const reactToMessage = (mentorshipId: string, messageId: string, reaction: string) => {
    if (socket) {
      socket.emit('react_to_message', {
        mentorshipId,
        messageId,
        reaction
      })
    }
  }

  const value = {
    socket,
    isConnected,
    joinMentorship,
    leaveMentorship,
    sendMessage,
    sendTyping,
    reactToMessage
  }

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  const context = useContext(SocketContext)
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}
