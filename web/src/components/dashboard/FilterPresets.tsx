/**
 * Filter Presets Component
 * Pre-defined filter combinations for quick access
 */

import React from 'react';
import { FilterState } from './FilterPanel';

export interface FilterPreset {
  id: string;
  name: string;
  icon: string;
  description: string;
  filters: Partial<FilterState>;
}

interface FilterPresetsProps {
  onSelectPreset: (preset: FilterPreset) => void;
  currentFilters: FilterState;
}

const FilterPresets: React.FC<FilterPresetsProps> = ({
  onSelectPreset,
  currentFilters,
}) => {
  const presets: FilterPreset[] = [
    {
      id: 'trending',
      name: 'Produk Trending',
      icon: '🔥',
      description: 'Produk dengan trend score tinggi dan sales naik',
      filters: {
        sort_by: 'trend_score',
        sort_order: 'desc',
        min_rating: 4.5,
        min_sales: 500,
      },
    },
    {
      id: 'high_rating',
      name: 'Rating Tertinggi',
      icon: '⭐',
      description: 'Produk dengan rating 4.7+ dan banyak review',
      filters: {
        sort_by: 'rating',
        sort_order: 'desc',
        min_rating: 4.7,
        min_sales: 100,
      },
    },
    {
      id: 'best_sellers',
      name: 'Terlaris',
      icon: '💰',
      description: 'Produk dengan penjualan tertinggi',
      filters: {
        sort_by: 'sales',
        sort_order: 'desc',
        min_sales: 1000,
      },
    },
    {
      id: 'new_arrivals',
      name: 'Produk Terbaru',
      icon: '✨',
      description: 'Produk yang baru ditambahkan',
      filters: {
        sort_by: 'latest',
        sort_order: 'desc',
      },
    },
    {
      id: 'affordable',
      name: 'Terjangkau',
      icon: '💸',
      description: 'Produk di bawah Rp 100.000',
      filters: {
        sort_by: 'sales',
        sort_order: 'desc',
        max_price: 100000,
      },
    },
    {
      id: 'premium',
      name: 'Premium',
      icon: '💎',
      description: 'Produk di atas Rp 500.000',
      filters: {
        sort_by: 'rating',
        sort_order: 'desc',
        min_price: 500000,
        min_rating: 4.5,
      },
    },
    {
      id: 'hidden_gems',
      name: 'Hidden Gems',
      icon: '💎',
      description: 'Rating tinggi tapi belum terlalu banyak penjualan',
      filters: {
        sort_by: 'rating',
        sort_order: 'desc',
        min_rating: 4.7,
        min_sales: 50,
        max_sales: 1000,
      },
    },
    {
      id: 'fast_movers',
      name: 'Fast Movers',
      icon: '🚀',
      description: 'Produk dengan velocity tinggi',
      filters: {
        sort_by: 'trend_score',
        sort_order: 'desc',
        min_sales: 500,
      },
    },
  ];

  return (
    <div className="mb-6">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">
        Filter Presets
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-3">
        {presets.map((preset) => (
          <button
            key={preset.id}
            onClick={() => onSelectPreset(preset)}
            className="p-3 bg-white border border-gray-200 rounded-lg hover:border-purple-400 hover:shadow-md transition-all text-left"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">{preset.icon}</span>
              <span className="font-semibold text-gray-800 text-sm">
                {preset.name}
              </span>
            </div>
            <p className="text-xs text-gray-500 line-clamp-2">
              {preset.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};

export default FilterPresets;
export type { FilterPreset };
