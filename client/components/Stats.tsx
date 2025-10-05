'use client'

import React from 'react'
import { useQuery } from 'react-query'
import axios from 'axios'

const Stats: React.FC = () => {
  // Fetch real statistics from API
  const { data: statsData, isLoading } = useQuery(
    'platformStats',
    () => axios.get('/api/stats/platform').then(res => res.data),
    {
      retry: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  )

  // Fallback stats if API is not available
  const fallbackStats = [
    { name: 'Active Mentors', value: '0' },
    { name: 'Successful Matches', value: '0' },
    { name: 'Open Source Projects', value: '0' },
    { name: 'Countries Represented', value: '0' },
  ]

  const stats = statsData?.stats || fallbackStats

  return (
    <div className="bg-primary-600">
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:py-16 lg:px-8 lg:flex lg:items-center lg:justify-between">
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          <span className="block">Ready to get started?</span>
          <span className="block text-primary-200">Join our growing community.</span>
        </h2>
        <div className="mt-8 flex lg:mt-0 lg:flex-shrink-0">
          <div className="inline-flex rounded-md shadow">
            <a
              href="/register"
              className="inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-primary-600 bg-white hover:bg-primary-50"
            >
              Get started
            </a>
          </div>
          <div className="ml-3 inline-flex rounded-md shadow">
            <a
              href="/about"
              className="inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-white bg-primary-500 hover:bg-primary-400"
            >
              Learn more
            </a>
          </div>
        </div>
      </div>
      
      {/* Stats Grid */}
      <div className="bg-white">
        <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.name} className="text-center">
                <div className="text-3xl font-bold text-primary-600">{stat.value}</div>
                <div className="text-sm font-medium text-gray-500">{stat.name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Stats
