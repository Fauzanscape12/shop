from PIL import Image, ImageDraw, ImageFont
import os

# Create assets directory if it doesn't exist
assets_dir = "assets"
if not os.path.exists(assets_dir):
    os.makedirs(assets_dir)

# Create a 128x128 base icon with gradient
size = 128
img = Image.new('RGB', (size, size), '#667eea')
d = ImageDraw.Draw(img)

# Draw gradient from top-left to bottom-right
for y in range(size):
    for x in range(size):
        # Gradient from #667eea (102, 126, 234) to #764ba2 (118, 75, 162)
        ratio = (x + y) / (2 * size)
        r = int(102 + (118 - 102) * ratio)
        g = int(126 + (75 - 126) * ratio)
        b = int(234 + (162 - 234) * ratio)
        d.rectangle([(x, y), (x+1, y+1)], fill=(r, g, b))

# Draw rounded rectangle border
padding = 8
corner_radius = 24
d.rounded_rectangle(
    [(padding, padding), (size-padding, size-padding)],
    radius=corner_radius,
    outline=(255, 255, 255, 180),
    width=3
)

# Try to use a system font for the rocket emoji
try:
    # Try Segoe UI Emoji (Windows) first
    font = ImageFont.truetype('C:\\Windows\\Fonts\\seguiemj.ttf', 80)
except:
    try:
        # Fallback to Arial
        font = ImageFont.truetype('arial.ttf', 72)
    except:
        # Use default font
        font = ImageFont.load_default()

# Center the rocket emoji
text = '🚀'
bbox = d.textbbox((0, 0), text, font=font)
text_width = bbox[2] - bbox[0]
text_height = bbox[3] - bbox[1]
position = ((size - text_width) // 2, (size - text_height) // 2 - 5)

d.text(position, text, font=font, fill='white')

# Generate all required sizes
sizes = [16, 32, 48, 128]
for s in sizes:
    resized = img.resize((s, s), Image.Resampling.LANCZOS)
    filename = os.path.join(assets_dir, f'icon{s}.png')
    resized.save(filename, 'PNG')
    print(f'Created: {filename}')

print('\n✅ All icons created successfully!')
