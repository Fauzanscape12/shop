/**
 * Saved Filters Component
 * Save and load custom filter combinations
 */

import React, { useState, useEffect } from 'react';
import { Check, Xmark } from '@/components/icons';
import { FilterState } from './FilterPanel';

interface SavedFilter {
  id: string;
  name: string;
  filters: FilterState;
  createdAt: string;
}

interface SavedFiltersProps {
  currentFilters: FilterState;
  onLoadFilter: (filters: FilterState) => void;
}

const SavedFilters: React.FC<SavedFiltersProps> = ({
  currentFilters,
  onLoadFilter,
}) => {
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');

  // Load saved filters from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('shopeemax-saved-filters');
    if (saved) {
      setSavedFilters(JSON.parse(saved));
    }
  }, []);

  // Save filters to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem(
      'shopeemax-saved-filters',
      JSON.stringify(savedFilters)
    );
  }, [savedFilters]);

  const handleSaveFilter = () => {
    if (!newFilterName.trim()) return;

    const newSaved: SavedFilter = {
      id: `filter-${Date.now()}`,
      name: newFilterName,
      filters: currentFilters,
      createdAt: new Date().toISOString(),
    };

    setSavedFilters([...savedFilters, newSaved]);
    setNewFilterName('');
    setShowSaveForm(false);
  };

  const handleDeleteFilter = (id: string) => {
    setSavedFilters(savedFilters.filter((f) => f.id !== id));
  };

  const handleLoadFilter = (saved: SavedFilter) => {
    onLoadFilter(saved.filters);
  };

  const getFilterSummary = (filters: FilterState): string => {
    const parts: string[] = [];

    if (filters.keyword) parts.push(`"${filters.keyword}"`);
    if (filters.category_id) parts.push('Category');
    if (filters.min_price > 0) parts.push(`Min Rp${filters.min_price.toLocaleString()}`);
    if (filters.max_price > 0) parts.push(`Max Rp${filters.max_price.toLocaleString()}`);
    if (filters.min_rating > 0) parts.push(`${filters.min_rating}+ ⭐`);
    if (filters.min_sales > 0) parts.push(`${filters.min_sales}+ sales`);
    if (filters.stock_only) parts.push('In Stock');

    if (parts.length === 0) return 'All filters';
    return parts.join(', ');
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">
          Filter Tersimpan
        </h3>
        <button
          onClick={() => setShowSaveForm(!showSaveForm)}
          className="text-sm text-purple-600 hover:text-purple-700 font-medium"
        >
          {showSaveForm ? 'Batal' : '+ Simpan Filter Saat Ini'}
        </button>
      </div>

      {/* Save Form */}
      {showSaveForm && (
        <div className="mb-3 p-3 bg-purple-50 rounded-lg">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nama Filter
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newFilterName}
              onChange={(e) => setNewFilterName(e.target.value)}
              placeholder="Contoh: Filter iPhone Murah"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              onKeyPress={(e) => e.key === 'Enter' && handleSaveFilter()}
            />
            <button
              onClick={handleSaveFilter}
              disabled={!newFilterName.trim()}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Simpan
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {getFilterSummary(currentFilters)}
          </p>
        </div>
      )}

      {/* Saved Filters List */}
      {savedFilters.length === 0 ? (
        <div className="text-center py-4 text-gray-500 text-sm">
          Belum ada filter tersimpan. Simpan filter saat ini untuk quick access!
        </div>
      ) : (
        <div className="space-y-2">
          {savedFilters.map((saved) => (
            <div
              key={saved.id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="flex-1">
                <div className="font-medium text-gray-800 text-sm">
                  {saved.name}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {getFilterSummary(saved.filters)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleLoadFilter(saved)}
                  className="p-2 text-purple-600 hover:bg-purple-100 rounded-lg transition-colors"
                  title="Load filter"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDeleteFilter(saved.id)}
                  className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                  title="Delete filter"
                >
                  <Xmark className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SavedFilters;
