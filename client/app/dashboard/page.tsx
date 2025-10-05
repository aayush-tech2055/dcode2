'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useQuery } from 'react-query'
import axios from 'axios'
import { 
  UserIcon, 
  ChatBubbleLeftRightIcon, 
  ChartBarIcon,
  CalendarIcon,
  StarIcon,
  TrophyIcon,
  UsersIcon,
  ClockIcon
} from '@heroicons/react/24/outline'
import Link from 'next/link'

interface DashboardStats {
  activeMentorships: number
  completedMentorships: number
  pendingRequests: number
  totalMentorships: number
  averageRating: number
  badges: string[]
}

interface RecentActivity {
  _id: string
  title: string
  status: string
  createdAt: string
  mentor?: { firstName: string; lastName: string; username: string }
  mentee?: { firstName: string; lastName: string; username: string }
}

const Dashboard: React.FC = () => {
  const { user } = useAuth()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([])

  // Fetch user statistics
  const { data: userStats, isLoading: statsLoading } = useQuery(
    'userStats',
    () => axios.get('/api/users/stats').then(res => res.data),
    { enabled: !!user }
  )

  // Fetch recent mentorships
  const { data: mentorships, isLoading: mentorshipsLoading } = useQuery(
    'recentMentorships',
    () => axios.get('/api/users/mentorships?limit=5').then(res => res.data),
    { enabled: !!user }
  )

  useEffect(() => {
    if (userStats) {
      setStats(userStats.stats)
    }
  }, [userStats])

  useEffect(() => {
    if (mentorships) {
      setRecentActivity(mentorships.mentorships)
    }
  }, [mentorships])

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Please log in to access your dashboard</h2>
          <Link href="/login" className="mt-4 inline-block btn-primary">
            Sign In
          </Link>
        </div>
      </div>
    )
  }

  const quickActions = [
    {
      name: 'Find Mentors',
      description: 'Discover mentors who match your interests',
      href: '/mentors',
      icon: UsersIcon,
      color: 'bg-blue-500',
    },
    {
      name: 'Find Mentees',
      description: 'Connect with mentees looking for guidance',
      href: '/mentees',
      icon: UserIcon,
      color: 'bg-green-500',
    },
    {
      name: 'Start Chat',
      description: 'Continue your mentorship conversations',
      href: '/chat',
      icon: ChatBubbleLeftRightIcon,
      color: 'bg-purple-500',
    },
    {
      name: 'Schedule Session',
      description: 'Plan your next mentorship session',
      href: '/schedule',
      icon: CalendarIcon,
      color: 'bg-orange-500',
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Welcome back, {user.firstName}!
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                  Here's what's happening with your mentorships today.
                </p>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900">{user.role}</p>
                  <p className="text-sm text-gray-500">@{user.username}</p>
                </div>
                <img
                  className="h-12 w-12 rounded-full"
                  src={user.avatar || `https://ui-avatars.com/api/?name=${user.firstName}+${user.lastName}`}
                  alt={user.firstName}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <UsersIcon className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Active Mentorships
                    </dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {statsLoading ? '...' : stats?.activeMentorships || 0}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <TrophyIcon className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Completed
                    </dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {statsLoading ? '...' : stats?.completedMentorships || 0}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <ClockIcon className="h-6 w-6 text-yellow-600" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Pending Requests
                    </dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {statsLoading ? '...' : stats?.pendingRequests || 0}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <StarIcon className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Average Rating
                    </dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {statsLoading ? '...' : (stats?.averageRating || 0).toFixed(1)}/5
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Quick Actions */}
          <div className="lg:col-span-1">
            <div className="bg-white shadow rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  Quick Actions
                </h3>
                <div className="space-y-3">
                  {quickActions.map((action) => (
                    <Link
                      key={action.name}
                      href={action.href}
                      className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors duration-200"
                    >
                      <div className={`flex-shrink-0 h-8 w-8 rounded-lg ${action.color} flex items-center justify-center`}>
                        <action.icon className="h-5 w-5 text-white" />
                      </div>
                      <div className="ml-3">
                        <p className="text-sm font-medium text-gray-900">
                          {action.name}
                        </p>
                        <p className="text-sm text-gray-500">
                          {action.description}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="lg:col-span-2">
            <div className="bg-white shadow rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  Recent Activity
                </h3>
                {mentorshipsLoading ? (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    ))}
                  </div>
                ) : recentActivity.length > 0 ? (
                  <div className="space-y-4">
                    {recentActivity.map((activity) => (
                      <div key={activity._id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-900">
                            {activity.title}
                          </p>
                          <p className="text-sm text-gray-500">
                            {activity.status === 'active' && 'Active mentorship'}
                            {activity.status === 'pending' && 'Pending request'}
                            {activity.status === 'completed' && 'Completed'}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            activity.status === 'active' ? 'bg-green-100 text-green-800' :
                            activity.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                            activity.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {activity.status}
                          </span>
                          <Link
                            href={`/mentorships/${activity._id}`}
                            className="text-primary-600 hover:text-primary-500 text-sm font-medium"
                          >
                            View
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <ChartBarIcon className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No activity yet</h3>
                    <p className="mt-1 text-sm text-gray-500">
                      Start by finding a mentor or mentee to begin your journey.
                    </p>
                    <div className="mt-6">
                      <Link href="/mentors" className="btn-primary">
                        Find Mentors
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
