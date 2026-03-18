/**
 * Components yang berat dan berpotensi circular dependency
 * Dipisah ke file terpisah untuk menghindari hoisting issues
 */

import React from 'react';
import type { ProductData } from '../SearchPageAnalytics/types';
import { formatCurrency, formatNumber } from '../SearchPageAnalytics/utils';
import { styles } from '../SearchPageAnalytics/styles';

export interface ProductDetailModalProps {
  products: ProductData[];
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ products, onClose }) => {
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 999999,
      padding: '20px',
      backdropFilter: 'blur(4px)',
    }}
    onClick={onClose}
    >
      <div
        style={{
          background: 'white',
          borderRadius: '12px',
          maxWidth: '1200px',
          maxHeight: '85vh',
          overflow: 'auto',
          padding: '24px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          width: '100%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          paddingBottom: '16px',
          borderBottom: '1px solid #e5e7eb',
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>
              📋 Detail Produk
            </h2>
            <p style={{ margin: '4px 0 0 0', color: '#6b7280', fontSize: '14px' }}>
              Total {products.length} produk
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              color: '#6b7280',
              padding: '8px',
            }}
            title="Tutup"
          >
            ✕
          </button>
        </div>

        {/* Products Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '13px',
          }}>
            <thead>
              <tr style={{
                background: '#f9fafb',
                borderBottom: '2px solid #e5e7eb',
              }}>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: 'bold' }}>#</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: 'bold' }}>Produk</th>
                <th style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>Harga</th>
                <th style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>Terjual</th>
                <th style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>Rating</th>
                <th style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>Ulasan</th>
                <th style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>Trend</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: 'bold' }}>Lokasi</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product, index) => (
                <tr key={product.id} style={{
                  borderBottom: '1px solid #e5e7eb',
                  background: product.ad ? '#fef3c7' : 'white',
                }}>
                  <td style={{ padding: '12px' }}>
                    {index + 1}
                    {product.ad && (
                      <span style={{
                        display: 'block',
                        fontSize: '10px',
                        color: '#92400e',
                        fontWeight: 'bold',
                      }}>
                        💰 IKLAN
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '12px' }}>
                    <div style={{ marginBottom: '4px', fontWeight: 'bold' }}>
                      {product.title}
                    </div>
                    {product.link && (
                      <a
                        href={`https://shopee.co.id${product.link}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '11px',
                          color: '#667eea',
                          textDecoration: 'none',
                        }}
                      >
                        🔗 Buka di Shopee
                      </a>
                    )}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>
                    {formatCurrency(product.price)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    {formatNumber(product.sold)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    <span style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      background: product.rating >= 4.5 ? '#dcfce7' :
                                  product.rating >= 4.0 ? '#fef3c7' : '#fee2e2',
                      color: product.rating >= 4.5 ? '#166534' :
                              product.rating >= 4.0 ? '#92400e' : '#991b1b',
                      fontWeight: 'bold',
                    }}>
                      {product.rating.toFixed(1)} ⭐
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    {product.reviewCount > 0 ? formatNumber(product.reviewCount) : '-'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    <span style={{
                      color: product.trendPercentage >= 0 ? '#166534' : '#dc2626',
                      fontWeight: 'bold',
                    }}>
                      {product.trendPercentage >= 0 ? '+' : ''}{product.trendPercentage}%
                    </span>
                  </td>
                  <td style={{ padding: '12px', fontSize: '12px', color: '#6b7280' }}>
                    {product.shopLocation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary */}
        <div style={{
          marginTop: '20px',
          padding: '16px',
          background: '#f0f9ff',
          borderRadius: '8px',
          border: '1px solid #bae6fd',
        }}>
          <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '8px' }}>
            📊 Ringkasan Data
          </div>
          <div style={{ fontSize: '12px', color: '#6b7280' }}>
            • Total produk: {products.length}<br />
            • Produk iklan: {products.filter(p => p.ad).length}<br />
            • Produk non-iklan: {products.filter(p => !p.ad).length}<br />
            • Rata-rata rating: {(products.reduce((sum, p) => sum + p.rating, 0) / products.length).toFixed(1)} ⭐
          </div>
        </div>
      </div>
    </div>
  );
};
