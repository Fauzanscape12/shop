/**
 * Dashboard Product List Component
 * Displays products with SHOPTIK-style trend indicators
 */

import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  getDashboardProducts,
  DashboardProduct,
} from '@/api/dashboard';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/format';
import {
  getTrendColor,
  getTrendIcon,
  getRatingColor,
  formatTrendPercentage,
  getTrendBgColorClass,
  getTrendColorClass,
} from '@/utils/trend';
import FilterPanel, { FilterState } from './FilterPanel';
import ProductDetail from './ProductDetail';
import FilterPresets, { FilterPreset } from './FilterPresets';
import SavedFilters from './SavedFilters';
import { Search, TrendUp, TrendDown, TrendFlat } from '@/components/icons';
import { getCategories } from '@/api/dashboard';

interface Category {
  id: string;
  name: string;
  total_products: number;
}

interface DashboardProductListProps {
  onProductClick?: (product: DashboardProduct) => void;
}

const DashboardProductList: React.FC<DashboardProductListProps> = ({
  onProductClick,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState<DashboardProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const handleProductClick = (product: DashboardProduct) => {
    setSelectedProductId(product.id);
    onProductClick?.(product);
  };

  // Initialize filters from URL params
  const [filters, setFilters] = useState<FilterState>({
    keyword: searchParams.get('keyword') || '',
    category_id: searchParams.get('category_id') || '',
    min_price: parseFloat(searchParams.get('min_price') || '0'),
    max_price: parseFloat(searchParams.get('max_price') || '0'),
    min_rating: parseFloat(searchParams.get('min_rating') || '0'),
    min_sales: parseInt(searchParams.get('min_sales') || '0'),
    max_sales: parseInt(searchParams.get('max_sales') || '0'),
    stock_only: searchParams.get('stock_only') === 'true',
    sort_by: searchParams.get('sort_by') || 'trend_score',
    sort_order: (searchParams.get('sort_order') || 'desc') as 'asc' | 'desc',
  });

  // Update URL params when filters change
  useEffect(() => {
    const params: Record<string, string> = {};

    if (filters.keyword) params.keyword = filters.keyword;
    if (filters.category_id) params.category_id = filters.category_id;
    if (filters.min_price > 0) params.min_price = filters.min_price.toString();
    if (filters.max_price > 0) params.max_price = filters.max_price.toString();
    if (filters.min_rating > 0) params.min_rating = filters.min_rating.toString();
    if (filters.min_sales > 0) params.min_sales = filters.min_sales.toString();
    if (filters.max_sales > 0) params.max_sales = filters.max_sales.toString();
    if (filters.stock_only) params.stock_only = 'true';
    if (filters.sort_by !== 'trend_score') params.sort_by = filters.sort_by;
    if (filters.sort_order !== 'desc') params.sort_order = filters.sort_order;
    if (page > 1) params.page = page.toString();

    setSearchParams(params, { replace: true });
  }, [filters, page, setSearchParams]);

  useEffect(() => {
    setPage(1); // Reset to first page when filters change
    fetchProducts();
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [page]);

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await getCategories();
        setCategories(response.data);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      }
    };
    fetchCategories();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await getDashboardProducts({
        keyword: filters.keyword || undefined,
        category_id: filters.category_id || undefined,
        min_price: filters.min_price > 0 ? filters.min_price : undefined,
        max_price: filters.max_price > 0 ? filters.max_price : undefined,
        min_rating: filters.min_rating > 0 ? filters.min_rating : undefined,
        min_sales: filters.min_sales > 0 ? filters.min_sales : undefined,
        sort_by: filters.sort_by,
        sort_order: filters.sort_order,
        page,
        page_size: 20,
      });

      setProducts(response.data);
      setTotal(response.total);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch products:', err);
      setError('Gagal memuat produk');
    } finally {
      setLoading(false);
    }
  };

  const handleFiltersChange = (newFilters: FilterState) => {
    setFilters(newFilters);
  };

  const handleResetFilters = () => {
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
    setFilters(defaultFilters);
  };

  const handleSelectPreset = (preset: FilterPreset) => {
    setFilters({
      ...filters,
      ...preset.filters,
    });
  };

  const totalPages = Math.ceil(total / 20);

  // Count active filters
  const activeFilterCount = [
    filters.keyword,
    filters.category_id,
    filters.min_price > 0,
    filters.max_price > 0,
    filters.min_rating > 0,
    filters.min_sales > 0,
    filters.max_sales > 0,
    filters.stock_only,
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Filter Panel - Sidebar on Desktop */}
      <div className="lg:w-80 flex-shrink-0">
        <FilterPanel
          filters={filters}
          onFiltersChange={handleFiltersChange}
          onReset={handleResetFilters}
          isOpen={filterPanelOpen}
          onToggle={() => setFilterPanelOpen(!filterPanelOpen)}
          categories={categories.map(cat => ({ id: cat.id, name: cat.name }))}
        />
      </div>

      {/* Products List - Main Content */}
      <div className="flex-1 space-y-4">
        {/* Filter Presets */}
        <FilterPresets
          onSelectPreset={handleSelectPreset}
          currentFilters={filters}
        />

        {/* Saved Filters */}
        <SavedFilters
          currentFilters={filters}
          onLoadFilter={setFilters}
        />

        {/* Quick Stats Bar */}
        <div className="bg-white rounded-lg shadow-md p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Search Bar */}
            <div className="flex-1 min-w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari produk..."
                  value={filters.keyword}
                  onChange={(e) => handleFiltersChange({ ...filters, keyword: e.target.value })}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Stats */}
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <span className="font-semibold text-gray-700">{formatNumber(total)}</span>
                <span className="text-gray-500 ml-1">produk</span>
              </div>

              {activeFilterCount > 0 && (
                <div className="text-sm">
                  <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full">
                    {activeFilterCount} filter aktif
                  </span>
                </div>
              )}

              <div className="text-sm text-gray-600">
                Halaman {page} dari {totalPages || 1}
              </div>
            </div>
          </div>
        </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat produk...</p>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <p className="text-red-600">{error}</p>
          <button
            onClick={fetchProducts}
            className="mt-2 text-sm text-red-600 underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Products List */}
      {!loading && !error && products.length > 0 && (
        <>
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase">
              <div className="col-span-4">Produk</div>
              <div className="col-span-2 text-center">Rating</div>
              <div className="col-span-2 text-right">Penjualan</div>
              <div className="col-span-2 text-right">Pendapatan</div>
              <div className="col-span-2 text-center">Trend</div>
            </div>

            {/* Products */}
            {products.map((product) => (
              <div
                key={product.id}
                onClick={() => onProductClick?.(product)}
                className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-gray-100 hover:bg-purple-50 transition-colors cursor-pointer"
              >
                {/* Product Info */}
                <div className="col-span-4">
                  <div className="flex items-start gap-3">
                    {product.cover_image && (
                      <img
                        src={product.cover_image}
                        alt={product.title}
                        className="w-16 h-16 object-cover rounded"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-800 truncate">
                        {product.title}
                      </h3>
                      <div className="text-sm text-gray-500 mt-1">
                        ID: {product.shopee_id}
                      </div>
                      {product.created_at && (
                        <div className="text-xs text-gray-400 mt-1">
                          Dibuat: {new Date(product.created_at).toLocaleDateString('id-ID')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Rating */}
                <div className="col-span-2 flex items-center justify-center">
                  <div
                    className="text-center"
                    style={{ color: getRatingColor(product.rating) }}
                  >
                    <div className="text-lg font-bold">
                      {product.rating.toFixed(1)} ⭐
                    </div>
                    <div className="text-xs text-gray-500">
                      {formatNumber(product.review_count)} ulasan
                    </div>
                  </div>
                </div>

                {/* Sales */}
                <div className="col-span-2 flex flex-col items-end justify-center">
                  <div className="text-sm text-gray-600">30 hari</div>
                  <div className="font-semibold text-gray-800">
                    {formatNumber(product.monthly_sales)}
                  </div>
                  <div className="text-xs text-gray-500">
                    Total: {formatNumber(product.total_sales)}
                  </div>
                </div>

                {/* Revenue */}
                <div className="col-span-2 flex flex-col items-end justify-center">
                  <div className="text-sm text-gray-600">30 hari</div>
                  <div className="font-semibold text-gray-800">
                    {formatCurrency(product.monthly_revenue)}
                  </div>
                  <div className="text-xs text-gray-500">
                    Total: {formatCurrency(product.total_revenue)}
                  </div>
                </div>

                {/* Trend */}
                <div className="col-span-2 flex items-center justify-center">
                  <div
                    className={`text-center px-3 py-2 rounded-lg ${getTrendBgColorClass(product.trend_percentage)}`}
                  >
                    <div className="text-2xl">
                      {product.trend_percentage > 0 ? (
                        <TrendUp className="w-6 h-6 mx-auto text-green-600" />
                      ) : product.trend_percentage < 0 ? (
                        <TrendDown className="w-6 h-6 mx-auto text-red-600" />
                      ) : (
                        <TrendFlat className="w-6 h-6 mx-auto text-gray-600" />
                      )}
                    </div>
                    <div className={`text-sm font-bold ${getTrendColorClass(product.trend_percentage)}`}>
                      {formatTrendPercentage(product.trend_percentage, false)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white rounded-lg shadow-md p-4 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Halaman {page} dari {totalPages}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Sebelumnya
                </button>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty State */}
      {!loading && !error && products.length === 0 && (
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <div className="text-gray-400 text-6xl mb-4">📦</div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">
            Tidak ada produk ditemukan
          </h3>
          <p className="text-gray-600">
            Coba ubah filter atau kata kunci pencarian
          </p>
        </div>
      )}

      {/* Product Detail Modal */}
      {selectedProductId && (
        <ProductDetail
          productId={selectedProductId}
          onClose={() => setSelectedProductId(null)}
        />
      )}
      </div>
    </div>
  );
};

export default DashboardProductList;
