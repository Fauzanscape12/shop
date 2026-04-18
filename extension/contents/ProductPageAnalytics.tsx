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
  category: string;
  ctime: number;
  liked_count: number;
  tier_variations: { name: string; options: string[] }[];
  models: VariantModel[];
}

interface CompetitorProduct {
  itemid: number;
  shopid: number;
  name: string;
  price: number;
  historical_sold: number;
  sold: number;
  shop_name: string;
  image: string;
  item_rating: { rating_star?: number } | null;
}

type TabKey = 'transaksi' | 'affiliate' | 'live' | 'kompetitor';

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

function formatDate(ts: number): string {
  if (!ts) return '-';
  const d = new Date(ts * 1000);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function estimateOmset(data: PDPData): number {
  const avgPrice = (data.price_min + data.price_max) / 2;
  const price = avgPrice > 100000 ? avgPrice / 100000 : avgPrice;
  return price * (data.historical_sold || data.sold || 0);
}

function formatOmset(n: number): string {
  if (n >= 1_000_000_000) return 'Rp ' + (n / 1_000_000_000).toFixed(1) + 'M';
  if (n >= 1_000_000) return 'Rp ' + (n / 1_000_000).toFixed(1) + 'jt';
  if (n >= 1_000) return 'Rp ' + (n / 1_000).toFixed(0) + 'rb';
  return 'Rp ' + n.toLocaleString('id-ID');
}

// ── Styles ──

const s = {
  // Inline card (compact, inserted in page)
  card: {
    fontFamily: tokens.fontFamily,
    background: tokens.colors.bgWhite,
    borderRadius: tokens.borderRadius.lg,
    border: `1px solid ${tokens.colors.border}`,
    overflow: 'hidden' as const,
    marginBottom: '16px',
  },
  cardHeader: {
    background: tokens.colors.gradient,
    padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
    color: 'white',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  cardTitle: {
    margin: 0,
    fontSize: tokens.fontSize.md,
    fontWeight: '600' as const,
  },
  badge: {
    fontSize: tokens.fontSize.xs,
    padding: `2px ${tokens.spacing.sm}`,
    borderRadius: tokens.borderRadius.sm,
    background: 'rgba(255,255,255,0.2)',
    whiteSpace: 'nowrap' as const,
  },
  cardBody: {
    padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: tokens.spacing.md,
    flexWrap: 'wrap' as const,
  },
  statsGrid: {
    display: 'flex',
    gap: tokens.spacing.lg,
    flexWrap: 'wrap' as const,
    fontSize: tokens.fontSize.base,
    color: tokens.colors.text,
  },
  statItem: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '2px',
  },
  statLabel: {
    fontSize: tokens.fontSize.xs,
    color: tokens.colors.textMuted,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  statValue: {
    fontSize: tokens.fontSize.lg,
    fontWeight: '700' as const,
    color: tokens.colors.text,
  },
  detailBtn: {
    background: tokens.colors.gradient,
    color: 'white',
    border: 'none',
    borderRadius: tokens.borderRadius.md,
    padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
    fontSize: tokens.fontSize.base,
    fontWeight: '600' as const,
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
    transition: 'opacity 0.15s',
  },

  // Modal overlay
  overlay: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: tokens.colors.bgOverlay,
    zIndex: tokens.zIndex.overlay,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    background: tokens.colors.bgWhite,
    borderRadius: tokens.borderRadius.xl,
    boxShadow: tokens.shadow.xl,
    width: '750px',
    maxWidth: '95vw',
    maxHeight: '85vh',
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden' as const,
    zIndex: tokens.zIndex.modal,
  },
  modalHeader: {
    background: tokens.colors.gradient,
    padding: `${tokens.spacing.lg} ${tokens.spacing.xl} ${tokens.spacing.md}`,
    color: 'white',
  },
  modalHeaderTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  modalTitle: {
    margin: 0,
    fontSize: tokens.fontSize.sm,
    fontWeight: '500' as const,
    opacity: 0.85,
    flex: 1,
  },
  modalProductName: {
    fontSize: tokens.fontSize.xl,
    fontWeight: '700' as const,
    lineHeight: '1.3',
    marginTop: '6px',
    letterSpacing: '-0.01em',
  },
  modalCategory: {
    fontSize: tokens.fontSize.xs,
    opacity: 0.5,
    marginTop: '2px',
    fontWeight: '400' as const,
    letterSpacing: '0.3px',
    textTransform: 'uppercase' as const,
  },
  modalLocation: {
    fontSize: tokens.fontSize.sm,
    opacity: 0.7,
    marginTop: '6px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  modalCloseBtn: {
    background: 'rgba(255,255,255,0.15)',
    border: 'none',
    color: 'white',
    cursor: 'pointer',
    fontSize: '14px',
    padding: '4px 8px',
    borderRadius: tokens.borderRadius.sm,
    opacity: 0.9,
    flexShrink: 0,
    transition: 'opacity 0.15s',
  },
  modalBody: {
    overflowY: 'auto' as const,
    flex: 1,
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
    position: 'sticky' as const,
    top: 0,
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

  // Tab bar
  tabBar: {
    display: 'flex',
    background: tokens.colors.bgWhite,
    padding: `${tokens.spacing.sm} ${tokens.spacing.lg} 0`,
    gap: tokens.spacing.sm,
    borderBottom: `1px solid ${tokens.colors.border}`,
  },
  tab: (active: boolean): React.CSSProperties => ({
    padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
    fontSize: tokens.fontSize.base,
    fontWeight: active ? '600' : '400',
    color: active ? tokens.colors.primary : tokens.colors.textMuted,
    background: 'transparent',
    border: 'none',
    borderBottom: active ? `2px solid ${tokens.colors.primary}` : '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.15s',
    whiteSpace: 'nowrap' as const,
    marginBottom: '-1px',
  }),

  // Stats grid for Transaksi tab
  modalStatsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: tokens.spacing.md,
    padding: tokens.spacing.lg,
    borderBottom: `1px solid ${tokens.colors.border}`,
  },
  modalStatCard: {
    background: tokens.colors.bgLight,
    borderRadius: tokens.borderRadius.md,
    padding: tokens.spacing.md,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '2px',
  },
  modalStatLabel: {
    fontSize: tokens.fontSize.xs,
    color: tokens.colors.textMuted,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  modalStatValue: {
    fontSize: tokens.fontSize.xl,
    fontWeight: '700' as const,
    color: tokens.colors.text,
  },

  // Placeholder tab
  placeholder: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 24px',
    gap: tokens.spacing.md,
    color: tokens.colors.textMuted,
  },
  placeholderIcon: {
    fontSize: '48px',
    opacity: 0.3,
  },
  placeholderText: {
    fontSize: tokens.fontSize.lg,
    fontWeight: '600' as const,
  },
  placeholderSub: {
    fontSize: tokens.fontSize.sm,
  },

  // Kompetitor summary cards
  kompetitorSummary: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: tokens.spacing.md,
    padding: tokens.spacing.lg,
    borderBottom: `1px solid ${tokens.colors.border}`,
  },

  // Loading state
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 24px',
    gap: tokens.spacing.md,
    color: tokens.colors.textMuted,
  },
};

// ── Tab: Transaksi ──

function TransaksiTab({ data }: { data: PDPData }) {
  const sortedModels = [...data.models].sort((a, b) => b.sold - a.sold);
  const totalStock = sortedModels.reduce((sum, m) => sum + m.stock, 0);
  const top20Threshold = sortedModels.length > 0
    ? sortedModels[Math.max(0, Math.ceil(sortedModels.length * 0.2) - 1)]?.sold || 0
    : 0;
  const ratingStr = data.item_rating?.rating_star
    ? data.item_rating.rating_star.toFixed(1)
    : '-';
  const omset = estimateOmset(data);

  function getRowStyle(model: VariantModel, idx: number): React.CSSProperties {
    if (model.sold > 0 && model.sold >= top20Threshold && top20Threshold > 0) return s.rowTopSeller;
    if (model.stock <= 5 && model.stock > 0) return s.rowLowStock;
    if (model.promotionid > 0) return s.rowPromo;
    return idx % 2 === 0 ? { background: tokens.colors.bgWhite } : { background: tokens.colors.bgLight };
  }

  return (
    <>
      {/* Stats Grid */}
      <div style={s.modalStatsGrid}>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Tanggal Upload</span>
          <span style={{ ...s.modalStatValue, fontSize: tokens.fontSize.lg }}>{formatDate(data.ctime)}</span>
        </div>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Omset Estimasi</span>
          <span style={{ ...s.modalStatValue, fontSize: tokens.fontSize.lg }}>{formatOmset(omset)}</span>
        </div>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Rating</span>
          <span style={s.modalStatValue}>{ratingStr} ⭐</span>
        </div>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Stok Total</span>
          <span style={s.modalStatValue}>{formatNumber(totalStock || data.stock)}</span>
        </div>
        {data.liked_count > 0 && (
          <div style={s.modalStatCard}>
            <span style={s.modalStatLabel}>Wishlist</span>
            <span style={s.modalStatValue}>{formatNumber(data.liked_count)}</span>
          </div>
        )}
        {data.sold > 0 && data.ctime > 0 && (
          <div style={s.modalStatCard}>
            <span style={s.modalStatLabel}>Penjualan/Bulan</span>
            <span style={s.modalStatValue}>{(() => {
              const months = Math.max(1, Math.floor((Date.now() / 1000 - data.ctime) / (30 * 86400)));
              return formatNumber(Math.round((data.historical_sold || data.sold) / months));
            })()}</span>
          </div>
        )}
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Total Penjualan</span>
          <span style={s.modalStatValue}>{formatNumber(data.historical_sold || data.sold)}</span>
        </div>
      </div>

      {/* Variant Table */}
      <table style={s.table}>
        <thead>
          <tr>
            <th style={{ ...s.th, ...s.tdNum }}>#</th>
            <th style={s.th}>Variant</th>
            <th style={{ ...s.th, ...s.thRight }}>Harga</th>
            <th style={{ ...s.th, ...s.thRight }}>Stok</th>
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
                  {model.promotionid > 0 && <span style={s.promoTag}> PROMO</span>}
                </td>
                <td style={{ ...s.td, ...s.tdRight }}>
                  {formatPrice(model.price)}
                  {hasDiscount && <span style={s.strikethrough}>{formatPrice(model.price_before_discount)}</span>}
                </td>
                <td style={{ ...s.td, ...s.tdRight, color: model.stock <= 5 ? tokens.colors.danger : tokens.colors.text }}>
                  {model.stock.toLocaleString('id-ID')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

// ── Tab: Placeholder (Affiliate / Live) ──

function PlaceholderTab({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) {
  return (
    <div style={s.placeholder}>
      <div style={s.placeholderIcon}>{icon}</div>
      <div style={s.placeholderText}>{title}</div>
      <div style={s.placeholderSub}>{subtitle}</div>
    </div>
  );
}

// ── Tab: Kompetitor ──

function KompetitorTab({ data }: { data: PDPData }) {
  const [competitors, setCompetitors] = useState<CompetitorProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetched, setFetched] = useState(false);
  const [error, setError] = useState('');
  const gotDataRef = useRef(false);

  useEffect(() => {
    if (fetched) return;
    setLoading(true);
    setFetched(true);
    gotDataRef.current = false;

    const handleResponse = (event: MessageEvent) => {
      if (event.data?.type !== 'shopemax-competitor-data') return;
      window.removeEventListener('message', handleResponse);
      gotDataRef.current = true;
      setLoading(false);
      if (event.data.error) {
        setError(event.data.error);
        return;
      }
      const products: CompetitorProduct[] = (event.data.products || [])
        .filter((p: any) => p.shopid !== data.shopid)
        .slice(0, 20);
      setCompetitors(products);
    };

    window.addEventListener('message', handleResponse);
    window.postMessage({
      type: 'shopemax-competitor-request',
      keyword: data.name,
      excludeShopid: data.shopid,
    }, '*');

    const timeout = setTimeout(() => {
      if (!gotDataRef.current) {
        window.removeEventListener('message', handleResponse);
        setLoading(false);
        setError('Timeout — tidak dapat memuat data kompetitor');
      }
    }, 15000);

    return () => {
      clearTimeout(timeout);
      window.removeEventListener('message', handleResponse);
    };
  }, []);

  if (loading) {
    return (
      <div style={s.loadingContainer}>
        <div style={{ fontSize: '24px' }}>...</div>
        <div style={{ fontSize: tokens.fontSize.sm }}>Mencari kompetitor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={s.placeholder}>
        <div style={s.placeholderIcon}>!</div>
        <div style={s.placeholderText}>{error}</div>
      </div>
    );
  }

  if (competitors.length === 0) {
    return (
      <div style={s.placeholder}>
        <div style={s.placeholderIcon}>0</div>
        <div style={s.placeholderText}>Tidak ada kompetitor ditemukan</div>
      </div>
    );
  }

  const avgPrice = competitors.reduce((sum, c) => sum + (c.price > 100000 ? c.price / 100000 : c.price), 0) / competitors.length;
  const avgSold = competitors.reduce((sum, c) => sum + (c.historical_sold || c.sold || 0), 0) / competitors.length;

  return (
    <>
      {/* Summary Cards */}
      <div style={s.kompetitorSummary}>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Jumlah Kompetitor</span>
          <span style={s.modalStatValue}>{competitors.length}</span>
        </div>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Rata-rata Harga</span>
          <span style={{ ...s.modalStatValue, fontSize: tokens.fontSize.lg }}>{formatPrice(avgPrice * 100000)}</span>
        </div>
        <div style={s.modalStatCard}>
          <span style={s.modalStatLabel}>Rata-rata Terjual</span>
          <span style={s.modalStatValue}>{formatNumber(Math.round(avgSold))}</span>
        </div>
      </div>

      {/* Competitor Table */}
      <table style={s.table}>
        <thead>
          <tr>
            <th style={{ ...s.th, ...s.tdNum }}>#</th>
            <th style={s.th}>Produk</th>
            <th style={s.th}>Toko</th>
            <th style={{ ...s.th, ...s.thRight }}>Harga</th>
            <th style={{ ...s.th, ...s.thRight }}>Terjual</th>
            <th style={{ ...s.th, textAlign: 'center' as const }}>Link</th>
          </tr>
        </thead>
        <tbody>
          {competitors.map((comp, idx) => (
            <tr key={comp.itemid} style={idx % 2 === 0 ? { background: tokens.colors.bgWhite } : { background: tokens.colors.bgLight }}>
              <td style={{ ...s.td, ...s.tdNum }}>{idx + 1}</td>
              <td style={{ ...s.td, maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>
                {comp.name}
              </td>
              <td style={{ ...s.td, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const, color: tokens.colors.textSecondary }}>
                {comp.shop_name || '-'}
              </td>
              <td style={{ ...s.td, ...s.tdRight }}>
                {formatPrice(comp.price)}
              </td>
              <td style={{ ...s.td, ...s.tdRight, color: (comp.historical_sold || comp.sold) === 0 ? tokens.colors.textMuted : tokens.colors.text }}>
                {(comp.historical_sold || comp.sold) > 0 ? formatNumber(comp.historical_sold || comp.sold) : '-'}
              </td>
              <td style={{ ...s.td, textAlign: 'center' as const }}>
                <a
                  href={`https://shopee.co.id/product/${comp.shopid}/${comp.itemid}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: tokens.colors.primary, textDecoration: 'none', fontSize: tokens.fontSize.sm }}
                >
                  Buka
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// ── Variant Modal (Tabbed) ──

const TAB_CONFIG: { key: TabKey; label: string }[] = [
  { key: 'transaksi', label: 'Transaksi' },
  { key: 'affiliate', label: 'Affiliate' },
  { key: 'live', label: 'Live' },
  { key: 'kompetitor', label: 'Kompetitor' },
];

function VariantModal({ data, onClose }: { data: PDPData; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<TabKey>('transaksi');
  const sortedModels = [...data.models].sort((a, b) => b.sold - a.sold);
  const totalStock = sortedModels.reduce((sum, m) => sum + m.stock, 0);
  const totalSold = sortedModels.reduce((sum, m) => sum + m.sold, 0);
  const bestSeller = sortedModels[0];
  const ratingStr = data.item_rating?.rating_star
    ? data.item_rating.rating_star.toFixed(1)
    : '-';

  const exportCSV = () => {
    if (activeTab === 'transaksi') {
      const headers = ['No', 'Variant', 'Harga', 'Harga Sebelum Diskon', 'Stok', 'Terjual', 'Promo'];
      const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
      const rows = sortedModels.map((m, i) => [
        i + 1, esc(m.name || '-'),
        m.price > 100000 ? Math.round(m.price / 100000) : m.price,
        m.price_before_discount > 0 ? (m.price_before_discount > 100000 ? Math.round(m.price_before_discount / 100000) : m.price_before_discount) : '',
        m.stock, m.sold, m.promotionid > 0 ? 'Yes' : 'No',
      ].join(','));
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      downloadCSV(csv, `variant_${data.itemid}.csv`);
    }
  };

  const downloadCSV = (csv: string, filename: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderFooter = () => {
    if (activeTab === 'transaksi') {
      return (
        <div style={s.footer}>
          <span>{sortedModels.length} variant</span>
          {bestSeller && bestSeller.sold > 0 && <span>Best: {bestSeller.name || '-'} ({formatNumber(bestSeller.sold)} terjual)</span>}
          <span>Total stok: {totalStock.toLocaleString('id-ID')}</span>
          {totalSold > 0 ? <span>Total terjual: {totalSold.toLocaleString('id-ID')}</span> : <span>Terjual (total): {formatNumber(data.historical_sold || data.sold)}</span>}
        </div>
      );
    }
    if (activeTab === 'kompetitor') {
      return (
        <div style={s.footer}>
          <span>Pencarian berdasarkan nama produk</span>
          <span>Data dari Shopee Search API</span>
        </div>
      );
    }
    return null;
  };

  return (
    <div style={s.overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={s.modal}>
        {/* Header */}
        <div style={s.modalHeader}>
          <div style={s.modalHeaderTop}>
            <div style={s.modalTitle}>
              {data.is_official_shop && <span style={{ background: 'rgba(255,255,255,0.2)', padding: '1px 6px', borderRadius: '3px', fontSize: tokens.fontSize.xs, marginRight: '6px', fontWeight: '600' }}>MALL</span>}
              {data.shop_name || '-'}
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
              {activeTab === 'transaksi' && (
                <button onClick={exportCSV} style={{ background: 'rgba(255,255,255,0.15)', color: 'white', border: 'none', borderRadius: tokens.borderRadius.sm, fontSize: tokens.fontSize.xs, cursor: 'pointer', padding: '3px 8px', opacity: 0.9, transition: 'opacity 0.15s' }}>
                  CSV
                </button>
              )}
              <button style={s.modalCloseBtn} onClick={onClose}>✕</button>
            </div>
          </div>
          {data.name && <div style={s.modalProductName}>{data.name}</div>}
          {data.category && <div style={s.modalCategory}>{data.category}</div>}
          {data.shop_location && <div style={s.modalLocation}>📍 {data.shop_location}</div>}
        </div>

        {/* Tab Bar */}
        <div style={s.tabBar}>
          {TAB_CONFIG.map(({ key, label }) => (
            <button
              key={key}
              style={s.tab(activeTab === key)}
              onClick={() => setActiveTab(key)}
              onMouseEnter={e => { if (activeTab !== key) e.currentTarget.style.color = tokens.colors.text; }}
              onMouseLeave={e => { if (activeTab !== key) e.currentTarget.style.color = tokens.colors.textMuted; }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div style={s.modalBody}>
          {activeTab === 'transaksi' && <TransaksiTab data={data} />}
          {activeTab === 'affiliate' && (
            <PlaceholderTab
              icon="$"
              title="Coming Soon"
              subtitle="Data komisi affiliate belum tersedia via Shopee API"
            />
          )}
          {activeTab === 'live' && (
            <PlaceholderTab
              icon="▶"
              title="Coming Soon"
              subtitle="Data kreator live streaming belum tersedia via Shopee API"
            />
          )}
          {activeTab === 'kompetitor' && <KompetitorTab data={data} />}
        </div>

        {/* Footer */}
        {renderFooter()}
      </div>
    </div>
  );
}

// ── Inline Card (compact summary) ──

function PDPInlineCard({ data, onOpenModal }: { data: PDPData; onOpenModal: () => void }) {
  const totalStock = data.models.reduce((sum, m) => sum + m.stock, 0);
  const totalSold = data.models.reduce((sum, m) => sum + m.sold, 0);
  const ratingStr = data.item_rating?.rating_star
    ? data.item_rating.rating_star.toFixed(1)
    : '-';
  const priceRange = data.price_min === data.price_max
    ? formatPrice(data.price_min)
    : `${formatPrice(data.price_min)} - ${formatPrice(data.price_max)}`;

  return (
    <div style={s.card}>
      <div style={s.cardHeader}>
        <h3 style={s.cardTitle}>Variant Breakdown</h3>
        <span style={s.badge}>ShopeeMax</span>
      </div>
      <div style={s.cardBody}>
        <div style={s.statsGrid}>
          <div style={s.statItem}>
            <span style={s.statLabel}>Terjual</span>
            <span style={s.statValue}>{formatNumber(data.historical_sold || data.sold)}</span>
          </div>
          <div style={s.statItem}>
            <span style={s.statLabel}>Rating</span>
            <span style={s.statValue}>{ratingStr}</span>
          </div>
          <div style={s.statItem}>
            <span style={s.statLabel}>Variant</span>
            <span style={s.statValue}>{data.models.length}</span>
          </div>
          <div style={s.statItem}>
            <span style={s.statLabel}>Stok</span>
            <span style={s.statValue}>{formatNumber(totalStock)}</span>
          </div>
          <div style={s.statItem}>
            <span style={s.statLabel}>Harga</span>
            <span style={{ ...s.statValue, fontSize: tokens.fontSize.md }}>{priceRange}</span>
          </div>
          {data.shop_name && (
            <div style={s.statItem}>
              <span style={s.statLabel}>Toko</span>
              <span style={{ ...s.statValue, fontSize: tokens.fontSize.md }}>{data.is_official_shop ? 'Mall ' : ''}{data.shop_name}</span>
            </div>
          )}
        </div>
        <button
          style={s.detailBtn}
          onClick={onOpenModal}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
        >
          Lihat Detail
        </button>
      </div>
    </div>
  );
}

// ── Wrapper: card + modal state ──

function PDPWidget({ data }: { data: PDPData }) {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <PDPInlineCard data={data} onOpenModal={() => setShowModal(true)} />
      {showModal && <VariantModal data={data} onClose={() => setShowModal(false)} />}
    </>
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
      category: d.category || '',
      ctime: d.ctime || 0,
      liked_count: d.liked_count || 0,
      tier_variations: d.tier_variations,
      models: d.models,
    });
  }, []);

  // Listen for PDP data from interceptor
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

    const requestTimer = setTimeout(() => {
      window.postMessage({ type: 'shopemax-pdp-data-request' }, '*');
    }, 300);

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

  // Widget injection — insert before .y_zeJr (shipping section)
  useEffect(() => {
    if (!pdpData) return;

    const renderWidget = () => {
      if (widgetRootRef.current) {
        widgetRootRef.current.render(<PDPWidget data={pdpData} />);
      }
    };

    if (widgetRootRef.current && document.getElementById('shopeemax-pdp-widget')) {
      renderWidget();
      return;
    }

    const existing = document.getElementById('shopeemax-pdp-widget');
    if (existing) existing.remove();

    const tryInject = () => {
      // Primary: before shipping section (.y_zeJr)
      const shippingSection = document.querySelector('.y_zeJr');
      if (shippingSection) {
        const widgetDiv = document.createElement('div');
        widgetDiv.id = 'shopeemax-pdp-widget';
        shippingSection.parentElement?.insertBefore(widgetDiv, shippingSection);
        widgetDivRef.current = widgetDiv;
        widgetRootRef.current = createRoot(widgetDiv);
        renderWidget();
        return true;
      }
      return false;
    };

    if (!tryInject()) {
      // Retry with MutationObserver — DOM may not be ready yet
      const observer = new MutationObserver(() => {
        if (tryInject()) observer.disconnect();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      // Timeout fallback: stop observing after 10s
      setTimeout(() => observer.disconnect(), 10000);
    }
  }, [pdpData]);

  return null;
}

// ── Plasmo Content Script Export ──

export default ProductPageAnalytics;
