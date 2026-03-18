/**
 * Filter Panel Component
 * Advanced filtering for product list - SHOPTIK style
 */

import React, { useState, useEffect } from 'react';
import { Xmark, Funnel } from '@/components/icons';

export interface FilterState {
  keyword: string;
  category_id: string;
  min_price: number;
  max_price: number;
  min_rating: number;
  min_sales: number;
  max_sales: number;
  stock_only: boolean;
  sort_by: string;
  sort_order: 'asc' | 'desc';
}

interface FilterPanelProps {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  onReset: () => void;
  isOpen: boolean;
  onToggle: () => void;
  categories?: Array<{ id: string; name: string }>;
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  filters,
  onFiltersChange,
  onReset,
  isOpen,
  onToggle,
  categories = [],
}) => {
  const [localFilters, setLocalFilters] = useState<FilterState>(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleChange = (field: keyof FilterState, value: any) => {
    const newFilters = { ...localFilters, [field]: value };
    setLocalFilters(newFilters);
  };

  const handleApply = () => {
    onFiltersChange(localFilters);
    if (window.innerWidth < 768) {
      onToggle(); // Close panel on mobile after apply
    }
  };

  const handleReset = () => {
    const defaultFilters: FilterState = {
      keyword: '',
      category_id: '',
      min_price: 0,
      max_price: 0,
      min_rating: 0,
      min_sales: 0,
      max_sales: 0,
      stock_only: false,
      sort_by: 'trend_score',
      sort_order: 'desc',
    };
    setLocalFilters(defaultFilters);
    onReset();
    if (window.innerWidth < 768) {
      onToggle(); // Close panel on mobile after reset
    }
  };

  const hasActiveFilters = () => {
    return (
      localFilters.keyword ||
      localFilters.category_id ||
      localFilters.min_price > 0 ||
      localFilters.max_price > 0 ||
      localFilters.min_rating > 0 ||
      localFilters.min_sales > 0 ||
      localFilters.max_sales > 0 ||
      localFilters.stock_only
    );
  };

  const ratingOptions = [
    { value: 0, label: 'Semua Rating' },
    { value: 4.7, label: '4.7+ ⭐⭐⭐⭐⭐' },
    { value: 4.5, label: '4.5+ ⭐⭐⭐⭐' },
    { value: 4.0, label: '4.0+ ⭐⭐⭐⭐' },
    { value: 3.5, label: '3.5+ ⭐⭐⭐' },
  ];

  const salesOptions = [
    { value: 0, label: 'Semua Penjualan' },
    { value: 10000, label: '10,000+ 🚀' },
    { value: 5000, label: '5,000+ 🔥' },
    { value: 1000, label: '1,000+ 📈' },
    { value: 100, label: '100+ 📊' },
  ];

  const sortOptions = [
    { value: 'trend_score', label: 'Trend Score' },
    { value: 'sales', label: 'Penjualan' },
    { value: 'price', label: 'Harga' },
    { value: 'rating', label: 'Rating' },
    { value: 'latest', label: 'Terbaru' },
  ];

  return (
    <>
      {/* Mobile Toggle Button */}
      <div className="lg:hidden mb-4">
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow"
        >
          <Funnel className="w-5 h-5" />
          <span className="font-medium">Filter & Urutkan</span>
          {hasActiveFilters() && (
            <span className="ml-2 px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
              Aktif
            </span>
          )}
        </button>
      </div>

      {/* Filter Panel */}
      <div
        className={`
          fixed lg:static inset-y-0 right-0 z-50 w-full lg:w-80 bg-white shadow-2xl lg:shadow-md
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Funnel className="w-6 h-6 text-purple-600" />
              Filter Produk
            </h2>
            <div className="flex items-center gap-2">
              {hasActiveFilters() && (
                <button
                  onClick={handleReset}
                  className="text-sm text-purple-600 hover:text-purple-700 font-medium"
                >
                  Reset
                </button>
              )}
              <button
                onClick={onToggle}
                className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
              >
                <Xmark className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Filters Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Keyword Search */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Cari Produk
              </label>
              <input
                type="text"
                placeholder="Ketik nama produk..."
                value={localFilters.keyword}
                onChange={(e) => handleChange('keyword', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>

            {/* Category Filter */}
            {categories.length > 0 && (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Kategori
                </label>
                <select
                  value={localFilters.category_id}
                  onChange={(e) => handleChange('category_id', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value="">Semua Kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Price Range */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Rentang Harga
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">Min:</span>
                  <input
                    type="number"
                    placeholder="0"
                    value={localFilters.min_price || ''}
                    onChange={(e) =>
                      handleChange('min_price', parseFloat(e.target.value) || 0)
                    }
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">Max:</span>
                  <input
                    type="number"
                    placeholder="Maksimal"
                    value={localFilters.max_price || ''}
                    onChange={(e) =>
                      handleChange('max_price', parseFloat(e.target.value) || 0)
                    }
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Format: Rupiah (tanpa titik/koma)
              </p>
            </div>

            {/* Rating Filter */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Rating Minimum
              </label>
              <select
                value={localFilters.min_rating}
                onChange={(e) => handleChange('min_rating', parseFloat(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {ratingOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Sales Filter */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Penjualan Minimum (30 Hari)
              </label>
              <select
                value={localFilters.min_sales}
                onChange={(e) => handleChange('min_sales', parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {salesOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Stock Only Toggle */}
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-gray-700">
                Produk dengan Stok
              </label>
              <button
                onClick={() => handleChange('stock_only', !localFilters.stock_only)}
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                  ${localFilters.stock_only ? 'bg-purple-600' : 'bg-gray-200'}
                `}
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                    ${localFilters.stock_only ? 'translate-x-6' : 'translate-x-1'}
                  `}
                />
              </button>
            </div>

            {/* Sort Options */}
            <div className="pt-4 border-t border-gray-200">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Urutkan Berdasarkan
              </label>
              <select
                value={localFilters.sort_by}
                onChange={(e) => handleChange('sort_by', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent mb-2"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <button
                  onClick={() => handleChange('sort_order', 'desc')}
                  className={`
                    flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors
                    ${localFilters.sort_order === 'desc'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }
                  `}
                >
                  Turun ↓
                </button>
                <button
                  onClick={() => handleChange('sort_order', 'asc')}
                  className={`
                    flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors
                    ${localFilters.sort_order === 'asc'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }
                  `}
                >
                  Naik ↑
                </button>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-6 border-t border-gray-200 space-y-2">
            <button
              onClick={handleApply}
              className="w-full px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors"
            >
              Terapkan Filter
            </button>
            {hasActiveFilters() && (
              <button
                onClick={handleReset}
                className="w-full px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
              >
                Reset Semua
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}
    </>
  );
};

export default FilterPanel;
