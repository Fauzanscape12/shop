/**
 * Dashboard API Client
 * SHOPTIK-style dashboard endpoints
 */

import { axiosClient } from './client';

export interface DashboardSummary {
  total_items: number;
  total_sales: number;
  total_revenue: number;
  avg_monthly_revenue: number;
  revenue_30days: number;
  sales_trend: number;
  top_performing_products: TrendingProduct[];
}

export interface TrendingProduct {
  id: string;
  title: string;
  cover_image: string | null;
  price: number;
  sales_count: number;
  rating: number;
  trend_score: number;
  sales_velocity: number;
  acceleration: number;
}

export interface DashboardProduct {
  id: string;
  shopee_id: string;
  title: string;
  cover_image: string | null;
  price: number;
  rating: number;
  review_count: number;
  monthly_sales: number;
  total_sales: number;
  monthly_revenue: number;
  total_revenue: number;
  stock: number;
  trend_percentage: number;
  created_at: string;
}

export interface DashboardProductsResponse {
  success: boolean;
  data: DashboardProduct[];
  total: number;
  page: number;
  page_size: number;
}

export interface TrendMetrics {
  product_id: string;
  title: string;
  trend_score: number;
  overall_trend: number;
  chart_data: {
    labels: string[];
    sales: number[];
    revenue: number[];
    velocity: number[];
  };
  current_metrics: {
    sales_velocity: number;
    acceleration: number;
    monthly_sales: number;
    rating: number;
  };
}

export interface TrendMetricsResponse {
  success: boolean;
  data: TrendMetrics;
}

/**
 * Get dashboard summary with key metrics
 */
export const getDashboardSummary = async (
  days: number = 30
): Promise<DashboardSummary> => {
  const response = await axiosClient.get<DashboardSummary>('/dashboard/summary', {
    params: { days }
  });
  return response.data;
};

/**
 * Get dashboard products list with enhanced metrics
 */
export const getDashboardProducts = async (
  params: {
    category_id?: string;
    min_price?: number;
    max_price?: number;
    min_rating?: number;
    min_sales?: number;
    keyword?: string;
    sort_by?: string;
    sort_order?: string;
    page?: number;
    page_size?: number;
    days?: number;
  } = {}
): Promise<DashboardProductsResponse> => {
  const response = await axiosClient.get<DashboardProductsResponse>('/dashboard/products', {
    params
  });
  return response.data;
};

/**
 * Get detailed trend metrics for a specific product
 */
export const getTrendMetrics = async (
  productId: string,
  days: number = 30
): Promise<TrendMetricsResponse> => {
  const response = await axiosClient.get<TrendMetricsResponse>(`/dashboard/metrics/trends`, {
    params: { product_id: productId, days }
  });
  return response.data;
};

/**
 * Get all categories for filter
 */
export const getCategories = async (): Promise<{
  success: boolean;
  data: Array<{ id: string; name: string; total_products: number }>;
}> => {
  const response = await axiosClient.get('/dashboard/categories');
  return response.data;
};
