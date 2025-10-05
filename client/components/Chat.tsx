'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useSocket } from '@/contexts/SocketContext'
import { useQuery } from 'react-query'
import axios from 'axios'
import { 
  PaperAirplaneIcon,
  PaperClipIcon,
  EmojiHappyIcon,
  UserIcon
} from '@heroicons/react/24/outline'
import { format } from 'date-fns'

interface Message {
  _id: string
  sender: {
    _id: string
    firstName: string
    lastName: string
    username: string
    avatar?: string
  }
  content: string
  type: string
  attachments?: Array<{
    filename: string
    originalName: string
    url: string
    mimeType: string
  }>
  createdAt: string
  readBy: Array<{
    user: string
    readAt: string
  }>
}

interface ChatProps {
  mentorshipId: string
}

const Chat: React.FC<ChatProps> = ({ mentorshipId }) => {
  const { user } = useAuth()
  const { socket, joinMentorship, leaveMentorship, sendMessage, sendTyping } = useSocket()
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [typingUsers, setTypingUsers] = useState<string[]>([])

  // Fetch messages
  const { data: messagesData, isLoading } = useQuery(
    ['messages', mentorshipId],
    () => axios.get(`/api/chat/${mentorshipId}/messages`).then(res => res.data),
    { enabled: !!mentorshipId }
  )

  useEffect(() => {
    if (messagesData) {
      setMessages(messagesData.messages || [])
    }
  }, [messagesData])

  useEffect(() => {
    if (socket && mentorshipId) {
      joinMentorship(mentorshipId)

      // Listen for new messages
      socket.on('new_message', (data) => {
        if (data.mentorshipId === mentorshipId) {
          setMessages(prev => [...prev, data.message])
        }
      })

      // Listen for typing indicators
      socket.on('user_typing', (data) => {
        if (data.mentorshipId === mentorshipId && data.userId !== user?._id) {
          setTypingUsers(prev => [...prev.filter(id => id !== data.userId), data.userId])
        }
      })

      socket.on('user_stopped_typing', (data) => {
        if (data.mentorshipId === mentorshipId) {
          setTypingUsers(prev => prev.filter(id => id !== data.userId))
        }
      })

      return () => {
        leaveMentorship(mentorshipId)
        socket.off('new_message')
        socket.off('user_typing')
        socket.off('user_stopped_typing')
      }
    }
  }, [socket, mentorshipId, user?._id, joinMentorship, leaveMentorship])

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault()
    if (newMessage.trim() && mentorshipId) {
      sendMessage(mentorshipId, newMessage.trim())
      setNewMessage('')
      
      // Stop typing indicator
      if (isTyping) {
        sendTyping(mentorshipId, false)
        setIsTyping(false)
      }
    }
  }

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value)
    
    if (!isTyping && e.target.value.trim()) {
      setIsTyping(true)
      sendTyping(mentorshipId, true)
    } else if (isTyping && !e.target.value.trim()) {
      setIsTyping(false)
      sendTyping(mentorshipId, false)
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && mentorshipId) {
      const formData = new FormData()
      formData.append('file', file)
      
      axios.post(`/api/chat/${mentorshipId}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      }).catch(error => {
        console.error('File upload error:', error)
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-white rounded-lg shadow">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => {
          const isOwnMessage = message.sender._id === user?._id
          return (
            <div
              key={message._id}
              className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex max-w-xs lg:max-w-md ${isOwnMessage ? 'flex-row-reverse' : 'flex-row'}`}>
                <img
                  className="h-8 w-8 rounded-full"
                  src={message.sender.avatar || `https://ui-avatars.com/api/?name=${message.sender.firstName}+${message.sender.lastName}`}
                  alt={message.sender.firstName}
                />
                <div className={`ml-2 ${isOwnMessage ? 'mr-2' : ''}`}>
                  <div className={`px-4 py-2 rounded-lg ${
                    isOwnMessage 
                      ? 'bg-primary-600 text-white' 
                      : 'bg-gray-100 text-gray-900'
                  }`}>
                    <p className="text-sm">{message.content}</p>
                    {message.attachments && message.attachments.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {message.attachments.map((attachment, index) => (
                          <div key={index} className="bg-white/20 rounded p-2">
                            <a
                              href={attachment.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm underline"
                            >
                              {attachment.originalName}
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {format(new Date(message.createdAt), 'HH:mm')}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
        
        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex justify-start">
            <div className="flex items-center space-x-2 bg-gray-100 rounded-lg px-4 py-2">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
              <span className="text-sm text-gray-500">
                {typingUsers.length === 1 ? 'Someone is typing...' : 'Multiple people are typing...'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="border-t border-gray-200 p-4">
        <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={newMessage}
              onChange={handleTyping}
              placeholder="Type a message..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          
          <label className="cursor-pointer">
            <PaperClipIcon className="h-6 w-6 text-gray-400 hover:text-gray-600" />
            <input
              type="file"
              onChange={handleFileUpload}
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.txt"
            />
          </label>
          
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PaperAirplaneIcon className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  )
}

export default Chat
