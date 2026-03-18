"""
Test ShopeeMax Scraper dengan Real HTML
Download HTML dari Shopee dan test scraping logic
"""

import requests
from bs4 import BeautifulSoup
import re
import json
import sys

# Fix encoding for Windows
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

def test_shopee_scraper(keyword="kondom"):
    """
    Download halaman pencarian Shopee dan test scraping
    """
    print(f"🔍 Testing scraper for keyword: {keyword}")
    print("=" * 60)

    url = f"https://shopee.co.id/search?keyword={keyword}"

    # Headers untuk mimic browser
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'DNT': '1',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
    }

    try:
        print(f"📥 Fetching {url}...")
        response = requests.get(url, headers=headers, timeout=10)
        print(f"✅ Status: {response.status_code}")
        print(f"📄 Content length: {len(response.text)} chars")

        if response.status_code != 200:
            print(f"❌ Failed to fetch page")
            return

        # Parse HTML
        soup = BeautifulSoup(response.text, 'html.parser')

        # Test selectors
        print("\n🔍 Testing selectors:")

        selectors = [
            ('.shopee-search-item-result__item', 'search-item-result'),
            ('[data-sqe="item"]', 'data-sqe items'),
            ('.col-xs-2-4', 'column products'),
            ('.shopee-item-card', 'item cards'),
        ]

        found_selector = None
        for selector, desc in selectors:
            elements = soup.select(selector)
            if elements:
                print(f"  ✅ {selector}: {len(elements)} elements ({desc})")
                if not found_selector:
                    found_selector = selector
            else:
                print(f"  ❌ {selector}: 0 elements ({desc})")

        if not found_selector:
            print("\n❌ No products found with any selector!")
            print("💡 Trying fallback search...")

            # Fallback: cari elemen dengan text "Rp"
            all_with_price = soup.find_all(string=re.compile(r'Rp\s*\d+'))
            print(f"  📦 Found {len(all_with_price)} elements with 'Rp' pattern")

            # Get parent elements
            potential_products = []
            for text in all_with_price[:20]:  # Limit to first 20
                parent = text.find_parent()
                if parent:
                    potential_products.append(parent)

            print(f"  🎯 Got {len(potential_products)} potential product containers")
            elements = potential_products
        else:
            elements = soup.select(found_selector)

        # Scrape products
        print(f"\n📋 Scraping {len(elements)} product elements...")

        products = []
        for idx, element in enumerate(elements[:10]):  # Limit to first 10
            try:
                # Extract title
                title_elem = element.select_one('.shopee-item-card__text-title, .Wl9yJi, .DgQEPu')
                title = title_elem.get_text(strip=True) if title_elem else ''

                if not title:
                    link_elem = element.select_one('a')
                    title = link_elem.get('title', '') if link_elem else ''
                    if not title:
                        title = link_elem.get_text(strip=True) if link_elem else ''

                # Extract price
                price_text = element.get_text()
                price_match = re.search(r'Rp\s*([\d.,]+)', price_text)
                price = 0
                if price_match:
                    price_str = price_match.group(1).replace('.', '').replace(',', '.')
                    price = float(price_str)

                # Extract sold
                sold = 0
                sold_patterns = [
                    r'(\d+(?:\.\d+)?)\s*rb',
                    r'(\d+(?:\.\d+)?)\s*ribu',
                    r'(\d+(?:,\d+)?)\s*telah\s*terjual',
                    r'terjual\s*(\d+)',
                ]

                for pattern in sold_patterns:
                    match = re.search(pattern, price_text.lower())
                    if match:
                        sold_num = float(match.group(1).replace(',', '.'))
                        if 'rb' in match.group(0) or 'ribu' in match.group(0):
                            sold_num *= 1000
                        sold = int(sold_num)
                        break

                # Extract rating
                rating = 0.0
                rating_match = re.search(r'(\d\.\d)\s*[\*★]?', price_text)
                if rating_match:
                    rating = float(rating_match.group(1))

                # Validate
                if price > 0 and title and len(title) > 5:
                    products.append({
                        'id': idx,
                        'title': title[:100],
                        'price': price,
                        'sold': sold,
                        'rating': rating,
                    })

                    if idx < 3:
                        print(f"  ✅ Product {idx+1}: {title[:40]} | Rp{price:,.0f} | {sold} sales | {rating}⭐")

            except Exception as e:
                print(f"  ❌ Error processing element {idx}: {e}")

        # Summary
        print(f"\n📊 Scraping Results:")
        print(f"  Total products scraped: {len(products)}")
        print(f"  Non-ad products: {len(products)}")

        if products:
            total_sales = sum(p['sold'] for p in products)
            total_revenue = sum(p['price'] * p['sold'] for p in products)
            avg_rating = sum(p['rating'] for p in products) / len(products) if products else 0

            print(f"  Total sales: {total_sales:,}")
            print(f"  Total revenue: Rp{total_revenue:,.0f}")
            print(f"  Avg rating: {avg_rating:.2f}⭐")

            # Save results
            with open('scrape_results.json', 'w', encoding='utf-8') as f:
                json.dump({
                    'keyword': keyword,
                    'total_products': len(products),
                    'products': products,
                    'summary': {
                        'total_sales': total_sales,
                        'total_revenue': total_revenue,
                        'avg_rating': avg_rating,
                    }
                }, f, indent=2, ensure_ascii=False)

            print(f"\n💾 Results saved to scrape_results.json")

            return products
        else:
            print(f"❌ No products scraped!")
            return []

    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
        return []

if __name__ == "__main__":
    # Install dependencies if needed
    try:
        import bs4
    except ImportError:
        print("❌ BeautifulSoup4 not found. Installing...")
        import subprocess
        subprocess.check_call(['pip', 'install', 'beautifulsoup4', 'requests'])
        import bs4

    # Run test
    test_shopee_scraper("kondom")
