/**
 * Type definitions untuk ShopeeMax
 */

export interface ProductData {
  id: string;
  title: string;
  price: number;
  sold: number;
  rating: number;
  image: string;
  shopLocation: string;
  ad: boolean;
  reviewCount: number;
  postingDate: string;
  trendPercentage: number;
  salesPerMonth: number;
  link?: string;
}

export interface SummaryData {
  totalItems: number;
  totalSales: number;
  totalRevenue: number;
  avgMonthlyRevenue: number;
  revenue30Days: number;
  salesTrend: number;
  dataSource?: 'api' | 'dom';
}

export interface SavedSearch {
  id: string;
  keyword: string;
  timestamp: number;
  products: ProductData[];
  summary: SummaryData;
}

export interface ShopeeAPIProduct {
  itemid: string | number;
  shopid: string | number;
  name?: string;
  price?: number;
  historical_sold?: number;
  sold?: number;
  item_rating?: {
    rating_star?: number;
    rating_count?: number[];
  };
  image?: string;
  cmt_count?: number;
  created_time?: number;
}

export interface ProductCandidate {
  element: Element;
  title: string;
  price: number;
  sold: number;
  rating: number;
  image: string;
  link: string;
  score: number;
}
