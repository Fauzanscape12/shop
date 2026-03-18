'use client'

import { useQuery } from '@tanstack/react-query'
import { apiClient, MarketSnapshot } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatNumber } from '@/lib/utils'
import { TrendingUp, ShoppingBag, Store, Package } from 'lucide-react'

export function MarketSnapshot() {
  const { data: snapshot, isLoading, error } = useQuery<MarketSnapshot>({
    queryKey: ['market-snapshot'],
    queryFn: () => apiClient.getMarketSnapshot(7),
    refetchInterval: 30000, // Refresh every 30 seconds
  })

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-20 bg-gray-200 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-red-600">Error loading market snapshot</p>
        </CardContent>
      </Card>
    )
  }

  const stats = [
    {
      title: 'Total Products',
      value: formatNumber(snapshot?.total_products || 0),
      icon: Package,
      color: 'text-blue-600',
    },
    {
      title: 'Total Shops',
      value: formatNumber(snapshot?.total_shops || 0),
      icon: Store,
      color: 'text-green-600',
    },
    {
      title: 'Market Value',
      value: formatCurrency(snapshot?.total_market_value || 0),
      icon: TrendingUp,
      color: 'text-purple-600',
    },
    {
      title: 'Avg Price',
      value: formatCurrency(snapshot?.avg_product_price || 0),
      icon: ShoppingBag,
      color: 'text-orange-600',
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
            <stat.icon className={`h-4 w-4 ${stat.color}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stat.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
