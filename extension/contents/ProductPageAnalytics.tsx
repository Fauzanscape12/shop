import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { PlasmoCSConfig } from 'plasmo';
import { tokens } from './SearchPageAnalytics/designTokens';

export const config: PlasmoCSConfig = {
  matches: [
    'https://shopee.co.id/*'
  ],
  all_frames: false,
  run_at: 'document_idle',
};

// ── Types ──

interface VariantModel {
  modelid: number;
  name: string;
  price: number;
  stock: number;
  sold: number;
  promotionid: number;
  price_before_discount: number;
}

interface PDPData {
  itemid: number;
  shopid: number;
  name: string;
  price_min: number;
  price_max: number;
  historical_sold: number;
  sold: number;
  stock: number;
  cmt_count: number;
  item_rating: { rating_star?: number; rating_count?: number[] } | null;
  shop_location: string;
  shop_name: string;
  is_official_shop: boolean;
  tier_variations: { name: string; options: string[] }[];
  models: VariantModel[];
}

// ── Helpers ──

function isPDPPage(): boolean {
  const p = location.pathname;
  return /\-i\.\d+\.\d+/.test(p) || /^\/product\/\d+\/\d+/.test(p);
}


function formatPrice(raw: number): string {
  const price = raw > 100000 ? raw / 100000 : raw;
  return 'Rp ' + Math.round(price).toLocaleString('id-ID');
}

function formatNumber(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'jt';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'rb';
  return n.toLocaleString('id-ID');
}

// ── Styles ──

const s = {
  container: {
    fontFamily: tokens.fontFamily,
    background: tokens.colors.bgWhite,
    borderRadius: tokens.borderRadius.xl,
    boxShadow: tokens.shadow.lg,
    overflow: 'hidden' as const,
    margin: '16px 0',
    zIndex: tokens.zIndex.widget,
    position: 'relative' as const,
    border: `1px solid ${tokens.colors.border}`,
  },
  header: {
    background: tokens.colors.gradient,
    padding: `${tokens.spacing.lg} ${tokens.spacing.xl}`,
    color: 'white',
  },
  headerTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: tokens.spacing.md,
  },
  headerTitle: {
    margin: 0,
    fontSize: tokens.fontSize.lg,
    fontWeight: '600' as const,
    lineHeight: '1.3',
    flex: 1,
  },
  badge: {
    fontSize: tokens.fontSize.xs,
    padding: `2px ${tokens.spacing.sm}`,
    borderRadius: tokens.borderRadius.sm,
    background: 'rgba(255,255,255,0.2)',
    whiteSpace: 'nowrap' as const,
    flexShrink: 0,
  },
  statsRow: {
    display: 'flex',
    gap: tokens.spacing.lg,
    marginTop: tokens.spacing.sm,
    fontSize: tokens.fontSize.sm,
    opacity: 0.9,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    fontSize: tokens.fontSize.base,
  },
  th: {
    padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
    textAlign: 'left' as const,
    borderBottom: `2px solid ${tokens.colors.border}`,
    fontSize: tokens.fontSize.sm,
    fontWeight: '600' as const,
    color: tokens.colors.textSecondary,
    background: tokens.colors.bgLight,
    cursor: 'pointer',
    userSelect: 'none' as const,
  },
  thRight: {
    textAlign: 'right' as const,
  },
  td: {
    padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
    borderBottom: `1px solid ${tokens.colors.border}`,
    fontSize: tokens.fontSize.base,
    color: tokens.colors.text,
  },
  tdRight: {
    textAlign: 'right' as const,
  },
  tdNum: {
    textAlign: 'center' as const,
    color: tokens.colors.textMuted,
    width: '30px',
  },
  footer: {
    padding: `${tokens.spacing.sm} ${tokens.spacing.xl}`,
    background: tokens.colors.bgLight,
    borderTop: `1px solid ${tokens.colors.border}`,
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap' as const,
    gap: tokens.spacing.sm,
    fontSize: tokens.fontSize.sm,
    color: tokens.colors.textSecondary,
  },
  rowTopSeller: {
    background: '#dcfce7',
  },
  rowLowStock: {
    background: '#fee2e2',
  },
  rowPromo: {
    background: '#fef3c7',
  },
  strikethrough: {
    textDecoration: 'line-through',
    color: tokens.colors.textMuted,
    fontSize: tokens.fontSize.xs,
    marginLeft: tokens.spacing.xs,
  },
  promoTag: {
    fontSize: tokens.fontSize.xs,
    color: tokens.colors.warning,
    fontWeight: '600' as const,
  },
  collapseBtn: {
    background: 'none',
    border: 'none',
    color: 'white',
    cursor: 'pointer',
    fontSize: tokens.fontSize.lg,
    padding: `2px ${tokens.spacing.sm}`,
    opacity: 0.8,
    flexShrink: 0,
  },
};

// ── Component ──

function VariantBreakdownCard({ data }: { data: PDPData }) {
  const [collapsed, setCollapsed] = useState(false);

  const sortedModels = [...data.models].sort((a, b) => b.sold - a.sold);
  const totalStock = sortedModels.reduce((sum, m) => sum + m.stock, 0);
  const totalSold = sortedModels.reduce((sum, m) => sum + m.sold, 0);
  const top20Threshold = sortedModels.length > 0
    ? sortedModels[Math.max(0, Math.ceil(sortedModels.length * 0.2) - 1)]?.sold || 0
    : 0;

  const bestSeller = sortedModels[0];
  const ratingStr = data.item_rating?.rating_star
    ? data.item_rating.rating_star.toFixed(1)
    : '-';

  const truncatedName = data.name.length > 60
    ? data.name.slice(0, 60) + '…'
    : data.name;

  function getRowStyle(model: VariantModel, idx: number): React.CSSProperties {
    if (model.sold > 0 && model.sold >= top20Threshold && top20Threshold > 0) return s.rowTopSeller;
    if (model.stock <= 5 && model.stock > 0) return s.rowLowStock;
    if (model.promotionid > 0) return s.rowPromo;
    return idx % 2 === 0 ? { background: tokens.colors.bgWhite } : { background: tokens.colors.bgLight };
  }

  return (
    <div style={s.container}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.headerTop}>
          <h3 style={s.headerTitle}>{truncatedName}</h3>
          <span style={s.badge}>ShopeeMax</span>
          <button
            style={s.collapseBtn}
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? '▼' : '▲'}
          </button>
        </div>
        <div style={s.statsRow}>
          <span>⭐ {ratingStr}</span>
          <span>Terjual: {formatNumber(data.historical_sold || data.sold)}</span>
          <span>Review: {formatNumber(data.cmt_count)}</span>
          {data.shop_name && <span>{data.is_official_shop ? '🏪 ' : ''}{data.shop_name}</span>}
          {data.shop_location && <span>📍 {data.shop_location}</span>}
        </div>
      </div>

      {/* Table */}
      {!collapsed && (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={s.table}>
              <thead>
                <tr>
                  <th style={{ ...s.th, ...s.tdNum }}>#</th>
                  <th style={s.th}>Variant</th>
                  <th style={{ ...s.th, ...s.thRight }}>Harga</th>
                  <th style={{ ...s.th, ...s.thRight }}>Stok</th>
                  <th style={{ ...s.th, ...s.thRight }}>Terjual</th>
                </tr>
              </thead>
              <tbody>
                {sortedModels.map((model, idx) => {
                  const rowStyle = getRowStyle(model, idx);
                  const hasDiscount = model.price_before_discount > 0 && model.price_before_discount > model.price;
                  return (
                    <tr key={model.modelid} style={rowStyle}>
                      <td style={{ ...s.td, ...s.tdNum }}>{idx + 1}</td>
                      <td style={s.td}>
                        {model.name || '-'}
                        {model.promotionid > 0 && (
                          <span style={s.promoTag}> PROMO</span>
                        )}
                      </td>
                      <td style={{ ...s.td, ...s.tdRight }}>
                        {formatPrice(model.price)}
                        {hasDiscount && (
                          <span style={s.strikethrough}>
                            {formatPrice(model.price_before_discount)}
                          </span>
                        )}
                      </td>
                      <td style={{ ...s.td, ...s.tdRight, color: model.stock <= 5 ? tokens.colors.danger : tokens.colors.text }}>
                        {model.stock.toLocaleString('id-ID')}
                      </td>
                      <td style={{ ...s.td, ...s.tdRight, fontWeight: idx === 0 ? '700' : '400' }}>
                        {model.sold.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div style={s.footer}>
            <span>{sortedModels.length} variant</span>
            {bestSeller && <span>Best: {bestSeller.name || '-'} ({formatNumber(bestSeller.sold)} terjual)</span>}
            <span>Total stok: {totalStock.toLocaleString('id-ID')}</span>
            <span>Total terjual: {totalSold.toLocaleString('id-ID')}</span>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main Content Script Component ──

function ProductPageAnalytics() {
  const [pdpData, setPdpData] = useState<PDPData | null>(null);
  const widgetRootRef = useRef<Root | null>(null);
  const widgetDivRef = useRef<HTMLDivElement | null>(null);

  const removeWidget = useCallback(() => {
    const existing = document.getElementById('shopeemax-pdp-widget');
    if (existing) existing.remove();
    widgetDivRef.current = null;
    widgetRootRef.current = null;
  }, []);

  const applyPdpData = useCallback((d: any) => {
    if (!d?.models || d.models.length === 0) return;
    setPdpData({
      itemid: d.itemid,
      shopid: d.shopid,
      name: d.name,
      price_min: d.price_min,
      price_max: d.price_max,
      historical_sold: d.historical_sold,
      sold: d.sold,
      stock: d.stock,
      cmt_count: d.cmt_count,
      item_rating: d.item_rating,
      shop_location: d.shop_location,
      shop_name: d.shop_name,
      is_official_shop: d.is_official_shop,
      tier_variations: d.tier_variations,
      models: d.models,
    });
  }, []);

  // Listen for PDP data from interceptor (MAIN world → ISOLATED world via postMessage)
  // + direct API fetch fallback if interceptor data doesn't arrive
  useEffect(() => {
    if (!isPDPPage()) return;
    let gotData = false;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.source !== 'shopemax-interceptor') return;

      if (event.data.type === 'shopemax-pdp-data-ready') {
        gotData = true;
        applyPdpData(event.data);
      } else if (event.data.type === 'shopemax-url-changed') {
        gotData = false;
        removeWidget();
        setPdpData(null);
        // Re-request PDP data if navigated to a product page
        if (isPDPPage()) {
          setTimeout(() => {
            window.postMessage({ type: 'shopemax-pdp-data-request' }, '*');
          }, 500);
          setTimeout(() => {
            if (!gotData) window.postMessage({ type: 'shopemax-pdp-data-request' }, '*');
          }, 3000);
        }
      }
    };

    window.addEventListener('message', handleMessage);

    // Request cached data from interceptor
    const requestTimer = setTimeout(() => {
      window.postMessage({ type: 'shopemax-pdp-data-request' }, '*');
    }, 300);

    // Retry request — webpack hook may need time to initialize
    const retryTimer = setTimeout(() => {
      if (!gotData) {
        window.postMessage({ type: 'shopemax-pdp-data-request' }, '*');
      }
    }, 3000);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(requestTimer);
      clearTimeout(retryTimer);
    };
  }, [applyPdpData, removeWidget]);

  // Widget injection
  useEffect(() => {
    if (!pdpData) return;

    const renderWidget = () => {
      if (widgetRootRef.current) {
        widgetRootRef.current.render(<VariantBreakdownCard data={pdpData} />);
      }
    };

    if (widgetRootRef.current && document.getElementById('shopeemax-pdp-widget')) {
      renderWidget();
      return;
    }

    const existing = document.getElementById('shopeemax-pdp-widget');
    if (existing) {
      const parent = existing.parentElement;
      existing.remove();
      if (parent && parent.children.length === 0 && parent.classList.contains('shopeemax-pdp-inject')) {
        parent.remove();
      }
    }

    const injectionPoints = [
      // Product briefing section
      () => {
        const briefing = document.querySelector('.product-briefing');
        if (briefing) {
          const container = document.createElement('div');
          container.className = 'shopeemax-pdp-inject';
          container.style.cssText = 'width: 100%;';
          briefing.parentElement?.insertBefore(container, briefing.nextSibling);
          return container;
        }
        return null;
      },
      // Product info area
      () => {
        const info = document.querySelector('[class*="product-info"]') ||
                     document.querySelector('[class*="pdp-main"]') ||
                     document.querySelector('[class*="item-briefing"]');
        if (info) {
          const container = document.createElement('div');
          container.className = 'shopeemax-pdp-inject';
          container.style.cssText = 'width: 100%;';
          info.parentElement?.insertBefore(container, info.nextSibling);
          return container;
        }
        return null;
      },
      // Fixed fallback
      () => {
        const container = document.createElement('div');
        container.className = 'shopeemax-pdp-inject';
        container.style.cssText = 'position: fixed; bottom: 20px; right: 20px; z-index: 10000; max-width: 500px; width: 95vw;';
        document.body.appendChild(container);
        return container;
      },
    ];

    for (const getContainer of injectionPoints) {
      try {
        const container = getContainer();
        if (container) {
          const widgetDiv = document.createElement('div');
          widgetDiv.id = 'shopeemax-pdp-widget';
          widgetDiv.style.cssText = 'position: relative; z-index: 10000; margin: 16px 0;';
          container.appendChild(widgetDiv);

          widgetDivRef.current = widgetDiv;
          widgetRootRef.current = createRoot(widgetDiv);
          renderWidget();
          break;
        }
      } catch (e) {}
    }
  }, [pdpData]);

  return null;
}

// ── Plasmo Content Script Export ──

export default ProductPageAnalytics;
