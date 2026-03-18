/**
 * Styles object untuk ShopeeMax
 */

export const styles = {
  widgetContainer: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '12px',
    padding: '20px',
    margin: '16px 0',
    color: 'white',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    position: 'relative' as const,
    zIndex: 9999,
    transition: 'opacity 0.3s ease',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  title: {
    margin: 0,
    fontSize: '20px',
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: '12px',
    opacity: 0.9,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '12px',
    marginBottom: '16px',
  },
  card: {
    background: 'rgba(255, 255, 255, 0.15)',
    padding: '12px',
    borderRadius: '8px',
    backdropFilter: 'blur(10px)',
  },
  cardLabel: {
    fontSize: '12px',
    opacity: 0.9,
    marginBottom: '4px',
  },
  cardValue: {
    fontSize: '20px',
    fontWeight: 'bold',
    display: 'block',
  },
  button: {
    padding: '12px 16px',
    background: 'white',
    color: '#667eea',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '14px',
    transition: 'all 0.2s',
  },
  buttonSecondary: {
    padding: '12px 16px',
    background: 'rgba(255, 255, 255, 0.2)',
    color: 'white',
    border: '1px solid rgba(255, 255, 255, 0.3)',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s',
    fontSize: '14px',
  },
  debugInfo: {
    fontSize: '11px',
    opacity: 0.7,
    marginTop: '8px',
    fontFamily: 'monospace',
  },
};
