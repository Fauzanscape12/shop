/**
 * Product Detail Component
 * Displays detailed product information with historical charts
 */

import React, { useState, useEffect } from 'react';
import { Xmark, Chart, TrendUp, TrendDown, TrendFlat, Refresh } from '@/components/icons';
import { getTrendMetrics, TrendMetrics } from '@/api/dashboard';
import {
  formatCurrency,
  formatNumber,
  formatDate,
} from '@/utils/format';
import {
  getTrendColor,
  getTrendIcon,
  getRatingColor,
  getRatingLabel,
  getTrendScoreColor,
  getTrendScoreRecommendation,
  getTrendColorClass,
  formatTrendPercentage,
} from '@/utils/trend';

interface ProductDetailProps {
  productId: string;
  onClose: () => void;
}

const ProductDetail: React.FC<ProductDetailProps> = ({ productId, onClose }) => {
  const [metrics, setMetrics] = useState<TrendMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    fetchMetrics();
  }, [productId, days]);

  const fetchMetrics = async () => {
    try {
      setLoading(true);
      const response = await getTrendMetrics(productId, days);
      setMetrics(response.data);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch product metrics:', err);
      setError('Gagal memuat detail produk');
    } finally {
      setLoading(false);
    }
  };

  const renderChart = () => {
    if (!metrics || metrics.chart_data.labels.length === 0) {
      return (
        <div className="text-center py-12 text-gray-500">
          <Chart className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>Data tidak tersedia</p>
        </div>
      );
    }

    // Simple SVG Chart Implementation
    const data = metrics.chart_data;
    const maxSales = Math.max(...data.sales);
    const maxRevenue = Math.max(...data.revenue);
    const maxVelocity = Math.max(...data.velocity);
    const chartHeight = 200;
    const chartWidth = 100;
    const points = data.sales.length;

    const generatePath = (values: number[], max: number) => {
      return values.map((val, i) => {
        const x = (i / (values.length - 1)) * chartWidth;
        const y = chartHeight - ((val / max) * chartHeight * 0.8) - 10;
        return `${x},${y}`;
      }).join(' ');
    };

    const generateAreaPath = (values: number[], max: number) => {
      const linePath = generatePath(values, max);
      return `${linePath} ${chartWidth},${chartHeight} 0,${chartHeight}`;
    };

    return (
      <div className="space-y-6">
        {/* Sales Chart */}
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-3">Penjualan Historis</h4>
          <div className="bg-gray-50 rounded-lg p-4">
            <svg viewBox={`0 0 100 ${chartHeight}`} className="w-full h-48">
              {/* Grid lines */}
              <line x1="0" y1={chartHeight * 0.25} x2="100" y2={chartHeight * 0.25} stroke="#e5e7eb" strokeWidth="0.5"/>
              <line x1="0" y1={chartHeight * 0.5} x2="100" y2={chartHeight * 0.5} stroke="#e5e7eb" strokeWidth="0.5"/>
              <line x1="0" y1={chartHeight * 0.75} x2="100" y2={chartHeight * 0.75} stroke="#e5e7eb" strokeWidth="0.5"/>

              {/* Area fill */}
              <polygon
                points={generateAreaPath(data.sales, maxSales)}
                fill="rgba(139, 92, 246, 0.1)"
              />

              {/* Line */}
              <polyline
                points={generatePath(data.sales, maxSales)}
                fill="none"
                stroke="#8b5cf6"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Data points */}
              {data.sales.map((val, i) => {
                const x = (i / (data.sales.length - 1)) * chartWidth;
                const y = chartHeight - ((val / maxSales) * chartHeight * 0.8) - 10;
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r="1.5"
                    fill="#8b5cf6"
                    className="hover:r-2 transition-all cursor-pointer"
                  />
                );
              })}
            </svg>
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>{data.labels[0]}</span>
              <span>Max: {formatNumber(maxSales)}</span>
              <span>{data.labels[data.labels.length - 1]}</span>
            </div>
          </div>
        </div>

        {/* Revenue Chart */}
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-3">Pendapatan Historis</h4>
          <div className="bg-gray-50 rounded-lg p-4">
            <svg viewBox={`0 0 100 ${chartHeight}`} className="w-full h-48">
              {/* Grid lines */}
              <line x1="0" y1={chartHeight * 0.25} x2="100" y2={chartHeight * 0.25} stroke="#e5e7eb" strokeWidth="0.5"/>
              <line x1="0" y1={chartHeight * 0.5} x2="100" y2={chartHeight * 0.5} stroke="#e5e7eb" strokeWidth="0.5"/>
              <line x1="0" y1={chartHeight * 0.75} x2="100" y2={chartHeight * 0.75} stroke="#e5e7eb" strokeWidth="0.5"/>

              {/* Area fill */}
              <polygon
                points={generateAreaPath(data.revenue, maxRevenue)}
                fill="rgba(16, 185, 129, 0.1)"
              />

              {/* Line */}
              <polyline
                points={generatePath(data.revenue, maxRevenue)}
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Data points */}
              {data.revenue.map((val, i) => {
                const x = (i / (data.revenue.length - 1)) * chartWidth;
                const y = chartHeight - ((val / maxRevenue) * chartHeight * 0.8) - 10;
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r="1.5"
                    fill="#10b981"
                    className="hover:r-2 transition-all cursor-pointer"
                  />
                );
              })}
            </svg>
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>{data.labels[0]}</span>
              <span>Max: {formatCurrency(maxRevenue)}</span>
              <span>{data.labels[data.labels.length - 1]}</span>
            </div>
          </div>
        </div>

        {/* Velocity Chart */}
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-3">Sales Velocity</h4>
          <div className="bg-gray-50 rounded-lg p-4">
            <svg viewBox={`0 0 100 ${chartHeight}`} className="w-full h-48">
              {/* Zero line */}
              <line x1="0" y1={chartHeight / 2} x2="100" y2={chartHeight / 2} stroke="#9ca3af" strokeWidth="0.5" strokeDasharray="2"/>

              {/* Line */}
              <polyline
                points={generatePath(data.velocity.map(v => Math.abs(v)), maxVelocity || 1)}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Data points */}
              {data.velocity.map((val, i) => {
                const x = (i / (data.velocity.length - 1)) * chartWidth;
                const y = chartHeight - ((Math.abs(val) / (maxVelocity || 1)) * chartHeight * 0.4) - chartHeight * 0.1;
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r="1.5"
                    fill={val >= 0 ? '#10b981' : '#ef4444'}
                    className="hover:r-2 transition-all cursor-pointer"
                  />
                );
              })}
            </svg>
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>{data.labels[0]}</span>
              <span>Max: {maxVelocity.toFixed(2)}</span>
              <span>{data.labels[data.labels.length - 1]}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-4xl w-full mx-4">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
            <span className="ml-4 text-gray-600">Memuat data produk...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-4xl w-full mx-4">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error || 'Data tidak tersedia'}</p>
            <button
              onClick={onClose}
              className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-screen overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-purple-50 to-blue-50">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">{metrics.title}</h2>
              <span
                className="px-3 py-1 rounded-full text-sm font-semibold"
                style={{ backgroundColor: `${getTrendScoreColor(metrics.trend_score)}20`, color: getTrendScoreColor(metrics.trend_score) }}
              >
                Score: {metrics.trend_score.toFixed(1)}
              </span>
            </div>
            <p className="text-gray-600">{getTrendScoreRecommendation(metrics.trend_score)}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Xmark className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Metrics */}
            <div className="space-y-4">
              {/* Current Metrics */}
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Metrik Saat Ini</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Trend Score</span>
                    <span className="text-lg font-bold" style={{ color: getTrendScoreColor(metrics.trend_score) }}>
                      {metrics.trend_score.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Sales Velocity</span>
                    <span className="text-lg font-semibold text-gray-800">
                      {metrics.current_metrics.sales_velocity.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Acceleration</span>
                    <span className="text-lg font-semibold text-gray-800">
                      {metrics.current_metrics.acceleration.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Monthly Sales</span>
                    <span className="text-lg font-semibold text-gray-800">
                      {formatNumber(metrics.current_metrics.monthly_sales)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Rating</span>
                    <span className="text-lg font-semibold" style={{ color: getRatingColor(metrics.current_metrics.rating) }}>
                      {metrics.current_metrics.rating.toFixed(1)} ⭐
                    </span>
                  </div>
                </div>
              </div>

              {/* Overall Trend */}
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Trend Keseluruhan</h3>
                <div className="flex items-center gap-3">
                  <div className="text-4xl">
                    {metrics.overall_trend > 0 ? (
                      <TrendUp className="w-10 h-10 text-green-600" />
                    ) : metrics.overall_trend < 0 ? (
                      <TrendDown className="w-10 h-10 text-red-600" />
                    ) : (
                      <TrendFlat className="w-10 h-10 text-gray-600" />
                    )}
                  </div>
                  <div>
                    <div className={`text-2xl font-bold ${getTrendColorClass(metrics.overall_trend)}`}>
                      {formatTrendPercentage(metrics.overall_trend)}
                    </div>
                    <div className="text-sm text-gray-600">
                      Dalam {days} hari terakhir
                    </div>
                  </div>
                </div>
              </div>

              {/* Date Range Selector */}
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-gray-800 mb-3">Periode Data</h3>
                <div className="flex flex-wrap gap-2">
                  {[7, 14, 30, 60, 90].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDays(d)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        days === d
                          ? 'bg-purple-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {d} Hari
                    </button>
                  ))}
                </div>
                <button
                  onClick={fetchMetrics}
                  className="w-full mt-3 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <Refresh className="w-4 h-4" />
                  Refresh Data
                </button>
              </div>
            </div>

            {/* Right Column - Charts */}
            <div className="lg:col-span-2">
              {renderChart()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
