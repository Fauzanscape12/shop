'use client'

import { useQuery } from '@tanstack/react-query'
import { apiClient, Product } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { formatCurrency, formatNumber } from '@/lib/utils'

export function TrendingProducts() {
  const { data: response, isLoading, error } = useQuery<{
    success: boolean
    data: Product[]
    total: number
  }>({
    queryKey: ['trending-products'],
    queryFn: () => apiClient.getTrendingProducts(0, 20),
    refetchInterval: 30000,
  })

  const products = response?.data || []

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-gray-200 rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-red-600">Error loading trending products</p>
        </CardContent>
      </Card>
    )
  }

  const getTrendIcon = (acceleration: number) => {
    if (acceleration > 0.5) return <TrendingUp className="h-4 w-4 text-green-600" />
    if (acceleration < -0.5) return <TrendingDown className="h-4 w-4 text-red-600" />
    return <Minus className="h-4 w-4 text-gray-600" />
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Trending Products</CardTitle>
        <p className="text-sm text-gray-600">
          {products.length} products with high trend scores
        </p>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No trending products yet. Start scraping to see trends!
          </div>
        ) : (
          <div className="space-y-4">
            {products.map((product, index) => (
              <div
                key={product.id}
                className="flex items-start gap-4 p-4 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-blue-100 text-blue-800 rounded-full font-semibold">
                  {index + 1}
                </div>

                {product.cover_image && (
                  <img
                    src={product.cover_image}
                    alt={product.title}
                    className="w-16 h-16 object-cover rounded"
                  />
                )}

                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-gray-900 truncate">
                    {product.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-lg font-bold text-blue-600">
                      {formatCurrency(product.price)}
                    </span>
                    <span className="text-sm text-gray-600">
                      {formatNumber(product.monthly_sales)} sold/month
                    </span>
                  </div>
                </div>

                <div className="flex-shrink-0 text-right">
                  <div className="flex items-center gap-1 mb-1">
                    {getTrendIcon(product.acceleration)}
                    <span className="text-sm font-semibold">
                      {product.trend_score.toFixed(1)}
                    </span>
                  </div>
                  <Badge variant="success">
                    Score: {product.trend_score.toFixed(0)}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
