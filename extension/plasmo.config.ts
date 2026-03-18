import type { PlasmoConfig } from "plasmo"

const config: PlasmoConfig = {
  id: "shopeemax-analytics",
  name: "ShopeeMax Analytics",
  version: "1.0.0",
  description: "Advanced market intelligence for Shopee products",
  permissions: [
    "storage",
    "activeTab"
  ],
  host_permissions: [
    "https://shopee.co.id/*",
    "http://localhost:8000/*"
  ]
}

export default config
