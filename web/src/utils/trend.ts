/**
 * Trend Calculation Helper Functions
 */

/**
 * Calculate trend percentage from two values
 * @param current - Current period value
 * @param previous - Previous period value
 * @returns Trend percentage
 */
export const calculateTrendPercentage = (
  current: number,
  previous: number
): number => {
  if (previous === 0) {
    return current > 0 ? 100 : 0; // 100% growth if starting from 0
  }
  return ((current - previous) / previous) * 100;
};

/**
 * Get trend color based on percentage
 * @param trend - Trend percentage
 * @returns Color code (hex)
 */
export const getTrendColor = (trend: number): string => {
  if (trend > 0) return '#10b981'; // Green for positive
  if (trend < 0) return '#ef4444'; // Red for negative
  return '#6b7280'; // Gray for neutral
};

/**
 * Get trend icon based on percentage
 * @param trend - Trend percentage
 * @returns Icon character
 */
export const getTrendIcon = (trend: number): string => {
  if (trend > 0) return '↗';
  if (trend < 0) return '↘';
  return '→';
};

/**
 * Get trend label based on percentage
 * @param trend - Trend percentage
 * @returns Label string
 */
export const getTrendLabel = (trend: number): string => {
  if (trend > 20) return 'Sangat Naik 🚀';
  if (trend > 5) return 'Naik 📈';
  if (trend > -5) return 'Stabil ➡️';
  if (trend > -20) return 'Turun 📉';
  return 'Sangat Turun 🔻';
};

/**
 * Get rating color based on rating value
 * @param rating - Rating value (0-5)
 * @returns Color code (hex)
 */
export const getRatingColor = (rating: number): string => {
  if (rating >= 4.7) return '#10b981'; // Excellent - Green
  if (rating >= 4.0) return '#f59e0b'; // Good - Yellow/Orange
  if (rating >= 3.5) return '#f97316'; // Average - Orange
  return '#ef4444'; // Poor - Red
};

/**
 * Get rating label based on rating value
 * @param rating - Rating value (0-5)
 * @returns Label string
 */
export const getRatingLabel = (rating: number): string => {
  if (rating >= 4.7) return 'Sangat Bagus ⭐⭐⭐⭐⭐';
  if (rating >= 4.0) return 'Bagus ⭐⭐⭐⭐';
  if (rating >= 3.5) return 'Cukup ⭐⭐⭐';
  if (rating >= 2.5) return 'Kurang ⭐⭐';
  return 'Buruk ⭐';
};

/**
 * Get trend score color based on score
 * @param score - Trend score (0-100)
 * @returns Color code (hex)
 */
export const getTrendScoreColor = (score: number): string => {
  if (score >= 70) return '#10b981'; // Hot - Green
  if (score >= 40) return '#f59e0b'; // Trending - Yellow/Orange
  if (score >= 20) return '#f97316'; // Watching - Orange
  return '#ef4444'; // Cold - Red
};

/**
 * Get trend score recommendation based on score
 * @param score - Trend score (0-100)
 * @returns Recommendation string
 */
export const getTrendScoreRecommendation = (score: number): string => {
  if (score >= 70) return '🔥 HOT PRODUCT - Beli Sekarang!';
  if (score >= 40) return '📈 TRENDING - Pertimbangkan';
  if (score >= 20) return '⚠️ WATCHING - Monitor';
  return '❄️ COLD - Hindari';
};

/**
 * Calculate compound monthly growth rate
 * @param startValue - Starting value
 * @param endValue - Ending value
 * @param months - Number of months
 * @returns CMGR as percentage
 */
export const calculateCMGR = (
  startValue: number,
  endValue: number,
  months: number
): number => {
  if (startValue === 0 || months === 0) return 0;
  return (Math.pow(endValue / startValue, 1 / months) - 1) * 100;
};

/**
 * Calculate moving average
 * @param data - Array of numbers
 * @param window - Window size
 * @returns Array of moving averages
 */
export const calculateMovingAverage = (
  data: number[],
  window: number
): number[] => {
  const result: number[] = [];

  for (let i = 0; i < data.length; i++) {
    if (i < window - 1) {
      result.push(0);
    } else {
      const slice = data.slice(i - window + 1, i + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      result.push(sum / window);
    }
  }

  return result;
};

/**
 * Detect trend direction from historical data
 * @param data - Array of historical values
 * @returns 'up', 'down', or 'stable'
 */
export const detectTrendDirection = (
  data: number[]
): 'up' | 'down' | 'stable' => {
  if (data.length < 2) return 'stable';

  const firstHalf = data.slice(0, Math.floor(data.length / 2));
  const secondHalf = data.slice(Math.floor(data.length / 2));

  const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

  const change = ((secondAvg - firstAvg) / firstAvg) * 100;

  if (change > 5) return 'up';
  if (change < -5) return 'down';
  return 'stable';
};

/**
 * Format trend percentage for display
 * @param trend - Trend percentage
 * @param withIcon - Include icon prefix
 * @returns Formatted string
 */
export const formatTrendPercentage = (
  trend: number,
  withIcon: boolean = true
): string => {
  const icon = withIcon ? getTrendIcon(trend) + ' ' : '';
  const sign = trend > 0 ? '+' : '';
  return `${icon}${sign}${trend.toFixed(2)}%`;
};

/**
 * Get color class for tailwind based on trend
 * @param trend - Trend percentage
 * @returns Tailwind color class
 */
export const getTrendColorClass = (trend: number): string => {
  if (trend > 0) return 'text-green-600';
  if (trend < 0) return 'text-red-600';
  return 'text-gray-600';
};

/**
 * Get background color class for tailwind based on trend
 * @param trend - Trend percentage
 * @returns Tailwind background color class
 */
export const getTrendBgColorClass = (trend: number): string => {
  if (trend > 0) return 'bg-green-100';
  if (trend < 0) return 'bg-red-100';
  return 'bg-gray-100';
};
