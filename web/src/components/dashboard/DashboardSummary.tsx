/**
 * Dashboard Summary Component - Simple Version
 */

import React, { useEffect, useState } from 'react';

interface MetricData {
  total_items: number;
  total_sales: number;
  total_revenue: string;
  avg_monthly_revenue: string;
  revenue_30days: string;
  sales_trend: number;
  top_performing_products: Array<{
    id: string;
    title: string;
    price: string;
    sales_count: number;
    rating: number;
    trend_score: number;
  }>;
}

const DashboardSummary: React.FC = () => {
  const [data, setData] = useState<MetricData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Use fetch directly instead of axios
      const response = await fetch('http://localhost:8000/api/v1/dashboard/summary');

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const json = await response.json();
      console.log('Dashboard data received:', json);

      setData(json);
      setError(null);
    } catch (err: any) {
      console.error('Error fetching dashboard:', err);
      setError(err.message || 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const formatRupiah = (amount: string | number): string => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat('id-ID').format(num);
  };

  // Loading state
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow p-6 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
              <div className="h-8 bg-gray-200 rounded w-2/3"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-600 font-semibold mb-2">Gagal memuat data</p>
        <p className="text-red-500 text-sm mb-4">{error}</p>
        <button
          onClick={fetchDashboardData}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
        >
          Coba Lagi
        </button>
        <details className="mt-4">
          <summary className="text-sm text-gray-600 cursor-pointer">
            Debug Info
          </summary>
          <div className="mt-2 text-xs text-gray-500">
            <p>Backend URL: http://localhost:8000</p>
            <p>Make sure backend is running on port 8000</p>
          </div>
        </details>
      </div>
    );
  }

  // Empty state
  if (!data) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
        <p className="text-yellow-800">Tidak ada data</p>
      </div>
    );
  }

  // Data loaded successfully
  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Items */}
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Total Item</span>
            <span className="text-2xl">📦</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatNumber(data.total_items)}
          </div>
        </div>

        {/* Total Sales */}
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Total Penjualan</span>
            <span className="text-2xl">🛒</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatNumber(data.total_sales)}
          </div>
        </div>

        {/* Total Revenue */}
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Total Pendapatan</span>
            <span className="text-2xl">💰</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatRupiah(data.total_revenue)}
          </div>
        </div>

        {/* Avg Monthly Revenue */}
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Rata-rata Omset/Bulan</span>
            <span className="text-2xl">📊</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatRupiah(data.avg_monthly_revenue)}
          </div>
        </div>

        {/* Revenue 30 Days */}
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Pendapatan 30 Hari</span>
            <span className="text-2xl">📈</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatRupiah(data.revenue_30days)}
          </div>
        </div>

        {/* Trend */}
        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Trend</span>
            <span className="text-2xl">{data.sales_trend > 0 ? '↗' : data.sales_trend < 0 ? '↘' : '→'}</span>
          </div>
          <div
            className="text-2xl font-bold"
            style={{
              color: data.sales_trend > 0 ? '#10b981' : data.sales_trend < 0 ? '#ef4444' : '#6b7280'
            }}
          >
            {data.sales_trend.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Top Products */}
      {data.top_performing_products && data.top_performing_products.length > 0 && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            ⏱️ Produk Terbaik
          </h3>
          <div className="space-y-3">
            {data.top_performing_products.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div className="flex-1">
                  <div className="font-medium text-gray-800 truncate">
                    {product.title}
                  </div>
                  <div className="text-sm text-gray-600 flex items-center gap-2 mt-1">
                    <span>⭐ {product.rating.toFixed(1)}</span>
                    <span>•</span>
                    <span>{formatNumber(product.sales_count)} terjual</span>
                    <span>•</span>
                    <span>{formatRupiah(product.price)}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-purple-600">
                    {product.trend_score.toFixed(1)}
                  </div>
                  <div className="text-xs text-gray-500">Trend Score</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Debug Info */}
      <div className="mt-8 p-4 bg-gray-100 rounded-lg">
        <h4 className="text-sm font-semibold text-gray-700 mb-2">Debug Info:</h4>
        <div className="text-xs text-gray-600 space-y-1">
          <p>✅ Backend: http://localhost:8000</p>
          <p>✅ Frontend: http://localhost:3004</p>
          <p>✅ Total Products: {data.total_items}</p>
          <p>✅ API Status: Connected</p>
        </div>
      </div>
    </div>
  );
};

export default DashboardSummary;
