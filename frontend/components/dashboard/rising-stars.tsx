'use client'

import { useQuery } from '@tanstack/react-query'
import { apiClient, Product } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Rocket, Star } from 'lucide-react'
import { formatCurrency, formatNumber } from '@/lib/utils'

export function RisingStars() {
  const { data: response, isLoading, error } = useQuery<{
    success: boolean
    data: Product[]
    total: number
  }>({
    queryKey: ['rising-products'],
    queryFn: () => apiClient.getRisingProducts(10, 10, 20),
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
          <p className="text-red-600">Error loading rising stars</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Rocket className="h-5 w-5 text-orange-600" />
          Rising Stars
        </CardTitle>
        <p className="text-sm text-gray-600">
          {products.length} products with high growth potential
        </p>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No rising stars detected yet. Need more sales data!
          </div>
        ) : (
          <div className="space-y-4">
            {products.map((product, index) => (
              <div
                key={product.id}
                className="flex items-start gap-4 p-4 border rounded-lg hover:bg-gray-50 bg-gradient-to-r from-orange-50 to-transparent"
              >
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-orange-100 text-orange-800 rounded-full font-semibold">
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
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-medium text-gray-900 truncate">
                      {product.title}
                    </h3>
                    <Badge variant="warning" className="flex items-center gap-1">
                      <Star className="h-3 w-3" />
                      Rising
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-blue-600">
                      {formatCurrency(product.price)}
                    </span>
                    <span className="text-gray-600">
                      {formatNumber(product.monthly_sales)} sales/month
                    </span>
                    <span className="text-green-600 font-semibold">
                      +{formatNumber(product.sales_velocity)}/day
                    </span>
                  </div>
                </div>

                <div className="flex-shrink-0 text-right">
                  <div className="text-sm text-gray-600 mb-1">Trend Score</div>
                  <div className="text-2xl font-bold text-orange-600">
                    {product.trend_score.toFixed(0)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
