'use client'

import React from 'react'
import { StarIcon } from '@heroicons/react/24/solid'
import { useQuery } from 'react-query'
import axios from 'axios'

const Testimonials: React.FC = () => {
  // Fetch real testimonials from API
  const { data: testimonialsData, isLoading } = useQuery(
    'testimonials',
    () => axios.get('/api/testimonials').then(res => res.data),
    {
      retry: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  )

  // Fallback testimonials if API is not available
  const fallbackTestimonials = [
    {
      content: "Join our community and share your mentorship experience!",
      author: {
        name: 'Community Member',
        role: 'Open Source Contributor',
        avatar: 'https://ui-avatars.com/api/?name=Community+Member&background=3b82f6&color=fff',
      },
    },
  ]

  const testimonials = testimonialsData?.testimonials || fallbackTestimonials

  if (isLoading) {
    return (
      <div className="bg-gray-50">
        <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:py-16 lg:px-8">
          <div className="lg:text-center">
            <h2 className="text-base text-primary-600 font-semibold tracking-wide uppercase">Testimonials</h2>
            <p className="mt-2 text-3xl leading-8 font-extrabold tracking-tight text-gray-900 sm:text-4xl">
              What our community says
            </p>
          </div>
          <div className="mt-10 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50">
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:py-16 lg:px-8">
        <div className="lg:text-center">
          <h2 className="text-base text-primary-600 font-semibold tracking-wide uppercase">Testimonials</h2>
          <p className="mt-2 text-3xl leading-8 font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            What our community says
          </p>
          <p className="mt-4 max-w-2xl text-xl text-gray-500 lg:mx-auto">
            Hear from developers who have found success through our mentorship platform.
          </p>
        </div>

        <div className="mt-10">
          <div className="space-y-8 md:grid md:grid-cols-2 md:gap-8 md:space-y-0 lg:grid-cols-3">
            {testimonials.map((testimonial, index) => (
              <div key={index} className="bg-white rounded-lg shadow-md p-6">
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <StarIcon key={i} className="h-5 w-5 text-yellow-400" />
                  ))}
                </div>
                <blockquote className="text-gray-600 mb-4">
                  "{testimonial.content}"
                </blockquote>
                <div className="flex items-center">
                  <img
                    className="h-10 w-10 rounded-full"
                    src={testimonial.author.avatar}
                    alt={testimonial.author.name}
                  />
                  <div className="ml-3">
                    <div className="text-sm font-medium text-gray-900">
                      {testimonial.author.name}
                    </div>
                    <div className="text-sm text-gray-500">
                      {testimonial.author.role}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Testimonials
