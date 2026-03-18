/**
 * Utility functions untuk ShopeeMax
 */

import type { ProductData } from './types';

export const formatCurrency = (value: number): string => {
  if (value >= 1000000) {
    return `Rp ${(value / 1000000).toFixed(1)} Juta`;
  } else if (value >= 1000) {
    return `Rp ${(value / 1000).toFixed(0)} rb`;
  }
  return `Rp ${value.toLocaleString('id-ID')}`;
};

export const formatNumber = (value: number): string => {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}rb`;
  }
  return value.toLocaleString('id-ID');
};

export const exportToCSV = (products: ProductData[], keyword: string) => {
  const headers = ['No', 'Nama Produk', 'Harga', 'Terjual', 'Rating', 'Ulasan', 'Trend', 'Lokasi', 'Link'];

  const rows = products.map((p, i) => [
    i + 1,
    `"${p.title.replace(/"/g, '""')}"`,
    p.price,
    p.sold,
    p.rating,
    p.reviewCount,
    p.trendPercentage,
    p.shopLocation,
    `https://shopee.co.id${p.link || ''}`,
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', `shopeemax_${keyword}_${Date.now()}.csv`);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  console.log('[ShopeeMax] ✅ CSV exported successfully!');
};
