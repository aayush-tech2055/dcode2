'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useQuery } from 'react-query'
import axios from 'axios'
import { 
  MagnifyingGlassIcon,
  FunnelIcon,
  UserIcon,
  StarIcon,
  MapPinIcon,
  CodeBracketIcon
} from '@heroicons/react/24/outline'
import Link from 'next/link'

interface User {
  _id: string
  username: string
  firstName: string
  lastName: string
  avatar?: string
  bio?: string
  role: string
  skills: Array<{ name: string; level: string }>
  interests: string[]
  location?: string
  stats: {
    mentorshipCount: number
    rating: { average: number; count: number }
  }
}

const MentorsPage: React.FC = () => {
  const { user } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [selectedLocation, setSelectedLocation] = useState('')
  const [sortBy, setSortBy] = useState('rating')

  // Fetch mentors
  const { data: mentorsData, isLoading, refetch } = useQuery(
    ['mentors', searchQuery, selectedSkills, selectedLocation, sortBy],
    () => {
      const params = new URLSearchParams({
        role: 'mentor',
        q: searchQuery,
        skills: selectedSkills.join(','),
        location: selectedLocation,
        sort: sortBy,
        limit: '20'
      })
      return axios.get(`/api/users/search?${params}`).then(res => res.data)
    },
    { enabled: !!user }
  )

  const mentors = mentorsData?.users || []

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    refetch()
  }

  const skillLevels = ['beginner', 'intermediate', 'advanced', 'expert']
  const commonSkills = [
    'JavaScript', 'Python', 'React', 'Node.js', 'TypeScript',
    'Java', 'C++', 'Go', 'Rust', 'Docker', 'Kubernetes',
    'AWS', 'Machine Learning', 'Data Science', 'Web Development'
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <h1 className="text-2xl font-bold text-gray-900">Find Mentors</h1>
            <p className="mt-1 text-sm text-gray-500">
              Connect with experienced developers who can guide your journey
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Filters Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Filters</h3>
              
              {/* Search */}
              <form onSubmit={handleSearch} className="mb-6">
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search mentors..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
              </form>

              {/* Skills Filter */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Skills</h4>
                <div className="space-y-2">
                  {commonSkills.map((skill) => (
                    <label key={skill} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={selectedSkills.includes(skill)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedSkills([...selectedSkills, skill])
                          } else {
                            setSelectedSkills(selectedSkills.filter(s => s !== skill))
                          }
                        }}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="ml-2 text-sm text-gray-700">{skill}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Location Filter */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Location</h4>
                <input
                  type="text"
                  placeholder="Enter location..."
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>

              {/* Sort By */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Sort By</h4>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="rating">Rating</option>
                  <option value="experience">Experience</option>
                  <option value="recent">Recently Active</option>
                </select>
              </div>

              <button
                onClick={() => refetch()}
                className="w-full btn-primary"
              >
                Apply Filters
              </button>
            </div>
          </div>

          {/* Mentors Grid */}
          <div className="lg:col-span-3">
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="bg-white rounded-lg shadow p-6 animate-pulse">
                    <div className="flex items-center mb-4">
                      <div className="h-12 w-12 bg-gray-200 rounded-full"></div>
                      <div className="ml-4">
                        <div className="h-4 bg-gray-200 rounded w-32 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-24"></div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="h-3 bg-gray-200 rounded w-full"></div>
                      <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : mentors.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {mentors.map((mentor: User) => (
                  <div key={mentor._id} className="bg-white rounded-lg shadow hover:shadow-md transition-shadow duration-200">
                    <div className="p-6">
                      <div className="flex items-center mb-4">
                        <img
                          className="h-12 w-12 rounded-full"
                          src={mentor.avatar || `https://ui-avatars.com/api/?name=${mentor.firstName}+${mentor.lastName}`}
                          alt={mentor.firstName}
                        />
                        <div className="ml-4">
                          <h3 className="text-lg font-medium text-gray-900">
                            {mentor.firstName} {mentor.lastName}
                          </h3>
                          <p className="text-sm text-gray-500">@{mentor.username}</p>
                        </div>
                      </div>

                      {mentor.bio && (
                        <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                          {mentor.bio}
                        </p>
                      )}

                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center">
                          <StarIcon className="h-4 w-4 text-yellow-400" />
                          <span className="ml-1 text-sm text-gray-600">
                            {mentor.stats.rating.average.toFixed(1)} ({mentor.stats.rating.count})
                          </span>
                        </div>
                        {mentor.location && (
                          <div className="flex items-center text-sm text-gray-500">
                            <MapPinIcon className="h-4 w-4 mr-1" />
                            {mentor.location}
                          </div>
                        )}
                      </div>

                      <div className="mb-4">
                        <h4 className="text-sm font-medium text-gray-900 mb-2">Skills</h4>
                        <div className="flex flex-wrap gap-2">
                          {mentor.skills.slice(0, 4).map((skill, index) => (
                            <span
                              key={index}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800"
                            >
                              {skill.name}
                            </span>
                          ))}
                          {mentor.skills.length > 4 && (
                            <span className="text-xs text-gray-500">
                              +{mentor.skills.length - 4} more
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-500">
                          {mentor.stats.mentorshipCount} mentorships
                        </div>
                        <Link
                          href={`/profile/${mentor._id}`}
                          className="btn-primary text-sm"
                        >
                          View Profile
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <UserIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No mentors found</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Try adjusting your search criteria or check back later.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default MentorsPage
