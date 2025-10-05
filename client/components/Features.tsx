'use client'

import React from 'react'
import { 
  UserGroupIcon, 
  ChatBubbleLeftRightIcon, 
  ChartBarIcon, 
  CodeBracketIcon,
  AcademicCapIcon,
  HeartIcon
} from '@heroicons/react/24/outline'

const Features: React.FC = () => {
  const features = [
    {
      name: 'Smart Matching',
      description: 'AI-powered algorithm matches mentors and mentees based on skills, interests, and availability.',
      icon: ChartBarIcon,
    },
    {
      name: 'Real-time Communication',
      description: 'Built-in chat system with file sharing, video calls, and instant messaging.',
      icon: ChatBubbleLeftRightIcon,
    },
    {
      name: 'Progress Tracking',
      description: 'Track mentorship goals, sessions, and achievements with detailed analytics.',
      icon: CodeBracketIcon,
    },
    {
      name: 'Community Building',
      description: 'Join groups, attend events, and connect with like-minded developers.',
      icon: UserGroupIcon,
    },
    {
      name: 'Learning Resources',
      description: 'Access curated resources, tutorials, and best practices from experienced mentors.',
      icon: AcademicCapIcon,
    },
    {
      name: 'Inclusive Environment',
      description: 'Dedicated to fostering diversity and inclusion in open source communities.',
      icon: HeartIcon,
    },
  ]

  return (
    <div className="py-12 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="lg:text-center">
          <h2 className="text-base text-primary-600 font-semibold tracking-wide uppercase">Features</h2>
          <p className="mt-2 text-3xl leading-8 font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            Everything you need to succeed
          </p>
          <p className="mt-4 max-w-2xl text-xl text-gray-500 lg:mx-auto">
            Our platform provides all the tools and features needed for successful mentorship relationships.
          </p>
        </div>

        <div className="mt-10">
          <dl className="space-y-10 md:space-y-0 md:grid md:grid-cols-2 md:gap-x-8 md:gap-y-10 lg:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.name} className="relative">
                <dt>
                  <div className="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-500 text-white">
                    <feature.icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="ml-16 text-lg leading-6 font-medium text-gray-900">{feature.name}</p>
                </dt>
                <dd className="mt-2 ml-16 text-base text-gray-500">{feature.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}

export default Features
