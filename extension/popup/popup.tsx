import { useEffect, useState } from "react"

function IndexPopup() {
  const [trackedProducts, setTrackedProducts] = useState<any[]>([])
  const [apiEndpoint, setApiEndpoint] = useState("http://localhost:8000")

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    if (chrome.storage) {
      const data = await chrome.storage.local.get(['apiEndpoint', 'trackedProducts'])
      setApiEndpoint(data.apiEndpoint || "http://localhost:8000")
      setTrackedProducts(data.trackedProducts || [])
    }
  }

  const openDashboard = () => {
    chrome.tabs.create({ url: 'http://localhost:3001' })
  }

  return (
    <div style={{
      padding: '20px',
      height: '100%',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    }}>
      <div style={{
        background: 'white',
        borderRadius: '12px',
        padding: '20px',
        height: 'calc(100% - 40px)',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Header */}
        <div style={{ marginBottom: '20px' }}>
          <h1 style={{
            margin: 0,
            fontSize: '20px',
            fontWeight: '700',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}>
            🚀 ShopeeMax Analytics
          </h1>
          <p style={{ margin: '5px 0 0', color: '#6b7280', fontSize: '13px' }}>
            Advanced Market Intelligence
          </p>
        </div>

        {/* Stats */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          marginBottom: '20px'
        }}>
          <div style={{
            padding: '12px',
            background: '#f3f4f6',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '24px', fontWeight: '700', color: '#667eea' }}>
              {trackedProducts.length}
            </div>
            <div style={{ fontSize: '12px', color: '#6b7280' }}>
              Tracked Products
            </div>
          </div>
          <div style={{
            padding: '12px',
            background: '#f3f4f6',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '24px', fontWeight: '700', color: '#10b981' }}>
              Active
            </div>
            <div style={{ fontSize: '12px', color: '#6b7280' }}>
              System Status
            </div>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button onClick={openDashboard} style={{
            padding: '12px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'transform 0.2s'
          }}
          onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
          >
            📊 Open Dashboard
          </button>

          <button style={{
            padding: '12px',
            background: '#f3f4f6',
            color: '#1f2937',
            border: 'none',
            borderRadius: '8px',
            fontWeight: '600',
            cursor: 'pointer'
          }}>
            ⚙️ Settings
          </button>

          <button style={{
            padding: '12px',
            background: '#f3f4f6',
            color: '#1f2937',
            border: 'none',
            borderRadius: '8px',
            fontWeight: '600',
            cursor: 'pointer'
          }}>
            📖 How to Use
          </button>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: 'auto',
          paddingTop: '15px',
          borderTop: '1px solid #e5e7eb',
          textAlign: 'center',
          fontSize: '11px',
          color: '#9ca3af'
        }}>
          Version 1.0.0 • Built with Plasmo
        </div>
      </div>
    </div>
  )
}

export default IndexPopup
