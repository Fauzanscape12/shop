'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Search, Loader2 } from 'lucide-react'

export function ScrapingForm() {
  const [keyword, setKeyword] = useState('')
  const [limit, setLimit] = useState(50)
  const [sortBy, setSortBy] = useState('sales')
  const queryClient = useQueryClient()

  const scrapeMutation = useMutation({
    mutationFn: () => apiClient.triggerScraping(keyword, limit, sortBy),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crawler-jobs'] })
      setKeyword('')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (keyword.trim()) {
      scrapeMutation.mutate()
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Start Scraping</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Keyword</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Enter product keyword..."
                className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={scrapeMutation.isPending}
              />
              <Button
                type="submit"
                disabled={!keyword.trim() || scrapeMutation.isPending}
              >
                {scrapeMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span className="ml-2">
                  {scrapeMutation.isPending ? 'Scraping...' : 'Scrape'}
                </span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Limit</label>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={scrapeMutation.isPending}
              >
                <option value="10">10 products</option>
                <option value="50">50 products</option>
                <option value="100">100 products</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={scrapeMutation.isPending}
              >
                <option value="sales">Top Sales</option>
                <option value="relevance">Relevance</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {scrapeMutation.data && (
            <div className={`p-4 rounded-lg ${
              scrapeMutation.data.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
            }`}>
              {scrapeMutation.data.message}
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
