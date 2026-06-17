import re
import sys

file_path = r"d:\arkoo_code\artifacts\arkoo-crm-frontend\src\pages\quotations.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# 1. Change initial state of activeQuotationType to "handmade"
content = content.replace(
    'const [activeQuotationType, setActiveQuotationType] = useState<"handmade" | "ga" | "pif" | "ai" | null>(null);',
    'const [activeQuotationType, setActiveQuotationType] = useState<"handmade" | "ga" | "pif" | "ai" | null>("handmade");'
)

# 2. Remove the "Generate AI Quotation" button (lines 3178-3187 approximately)
button_regex = r'<Button[^>]*onClick=\{generateAIQuotation\}[^>]*>.*?Generate AI Quotation\s*</Button>'
content = re.sub(button_regex, '', content, flags=re.DOTALL)

# 3. Rename "Handmade drawing Quotation" text
content = content.replace('Handmade drawing Quotation', 'Upload Project Document')
content = content.replace('Tier 1: Sketch & Handmade layouts', 'Upload blueprint or specification file')
content = content.replace('Click to upload Handmade drawing', 'Click to upload project document')
content = content.replace('Generate Handmade Quotation', 'Generate Quotation')

# 4. Remove 2nd and 3rd option cards
# Look for {/* 2nd Option: GA drawing Quotation Card */} and cut until {/* AI Generator / Proforma Sheet Output */}
ga_start = '{/* 2nd Option: GA drawing Quotation Card */}'
ai_start = '{/* AI Generator / Proforma Sheet Output */}'

idx1 = content.find(ga_start)
idx2 = content.find(ai_start)

if idx1 != -1 and idx2 != -1:
    content = content[:idx1] + content[idx2:]

# Also remove the location effect that changes activeQuotationType
# Lines 1758-1779
loc_effect = r'useEffect\(\(\) => \{\s*if \(location === "/quotations/handmade"[\s\S]*?\}, \[location, activeQuotationType\]\);'
content = re.sub(loc_effect, '', content)

with open(file_path, "w", encoding="utf-8") as f:
    f.write(content)
print("File updated successfully.")
