import { MarketSnapshot } from '@/components/dashboard/market-snapshot'
import { ScrapingForm } from '@/components/dashboard/scraping-form'
import { JobsList } from '@/components/dashboard/jobs-list'
import { TrendingProducts } from '@/components/dashboard/trending-products'
import { RisingStars } from '@/components/dashboard/rising-stars'

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                ShopeeMax Analytics
              </h1>
              <p className="text-sm text-gray-600">
                Advanced Market Intelligence Platform
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm text-gray-600">Backend Connected</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="space-y-8">
          {/* Market Snapshot */}
          <section>
            <h2 className="text-xl font-semibold mb-4">Market Overview</h2>
            <MarketSnapshot />
          </section>

          {/* Analytics */}
          <section className="grid gap-8 lg:grid-cols-2">
            <div>
              <h2 className="text-xl font-semibold mb-4">Trending Products</h2>
              <TrendingProducts />
            </div>
            <div>
              <h2 className="text-xl font-semibold mb-4">Rising Stars</h2>
              <RisingStars />
            </div>
          </section>

          {/* Scraping & Activity */}
          <section className="grid gap-8 lg:grid-cols-2">
            {/* Scraping Form */}
            <div>
              <h2 className="text-xl font-semibold mb-4">Start Scraping</h2>
              <ScrapingForm />
            </div>

            {/* Recent Jobs */}
            <div>
              <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
              <JobsList />
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-16">
        <div className="container mx-auto px-4 py-6">
          <div className="text-center text-sm text-gray-600">
            <p>ShopeeMax Analytics v1.0.0 • Built with Next.js & FastAPI</p>
            <p className="mt-1">Advanced Trend Detection & Sales Velocity Tracking</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
