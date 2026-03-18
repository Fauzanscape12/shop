/**
 * Main Dashboard Page
 * SHOPTIK-style analytics dashboard
 */

import React, { useState } from 'react';
import DashboardSummary from '../components/dashboard/DashboardSummary';
import DashboardProductList from '../components/dashboard/DashboardProductList';

const Dashboard: React.FC = () => {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                🚀 ShopeeMax Analytics
              </h1>
              <p className="text-gray-600 mt-1">
                Dashboard analitik performa produk Shopee
              </p>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={handleRefresh}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                🔄 Refresh
              </button>
              <div className="text-sm text-gray-500">
                Backend: {import.meta.env.VITE_API_URL || 'http://localhost:8000'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Summary Metrics */}
          <section>
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              Ringkasan Performa
            </h2>
            <DashboardSummary key={`summary-${refreshKey}`} />
          </section>

          {/* Product List with Filtering */}
          <section>
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              Produk & Analisis
            </h2>
            <DashboardProductList key={`products-${refreshKey}`} />
          </section>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
