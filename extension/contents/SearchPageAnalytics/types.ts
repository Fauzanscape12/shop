/**
 * Type definitions untuk ShopeeMax
 */

export interface ProductData {
  id: string;
  title: string;
  price: number;
  sold: number;
  sold30d: number;
  rating: number;
  image: string;
  shopLocation: string;
  ad: boolean;
  adMeta?: {
    adsid?: string;
    campaignid?: string;
    adType?: string;
    position?: number;
    estCTR?: number;
    estCPC?: number;
    estDailyBudget?: number;
    adScore?: number;
    targetKeywords?: { keyword: string; matchType: 'exact' | 'broad' | 'title'; relevance: number }[];
  };
  sellerType: 'mall' | 'star+' | 'star' | '';
  reviewCount: number;
  postingDate: string;
  postingTimestamp: number;
  trendPercentage: number;
  stock: number;
  link?: string;
}

export interface SummaryData {
  totalItems: number;
  totalSales: number;
  sales30Days: number;
  totalRevenue: number;
  revenue30Days: number;
  avgMonthlyRevenue: number;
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
  price_min?: number;
  historical_sold?: number;
  sold?: number;
  stock?: number;
  item_rating?: {
    rating_star?: number;
    rating_count?: number[];
  };
  image?: string;
  cmt_count?: number;
  ctime?: number;
  created_time?: number;
  shop_location?: string;
  is_ad?: boolean;
  is_official_shop?: boolean;
  is_preferred_plus_seller?: boolean;
  shopee_verified?: boolean;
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
