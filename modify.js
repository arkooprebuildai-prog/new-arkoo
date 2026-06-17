const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Change initial state of activeQuotationType to "handmade"
content = content.replace(
    'const [activeQuotationType, setActiveQuotationType] = useState<"handmade" | "ga" | "pif" | "ai" | null>(null);',
    'const [activeQuotationType, setActiveQuotationType] = useState<"handmade" | "ga" | "pif" | "ai" | null>("handmade");'
);

// 2. Remove the "Generate AI Quotation" button (lines 3178-3187 approximately)
const buttonRegex = /<Button[^>]*onClick=\{generateAIQuotation\}[^>]*>[\s\S]*?Generate AI Quotation\s*<\/Button>/g;
content = content.replace(buttonRegex, '');

// 3. Rename "Handmade drawing Quotation" text
content = content.replace(/Handmade drawing Quotation/g, 'Upload Project Document');
content = content.replace(/Tier 1: Sketch & Handmade layouts/g, 'Upload blueprint or specification file');
content = content.replace(/Click to upload Handmade drawing/g, 'Click to upload project document');
content = content.replace(/Generate Handmade Quotation/g, 'Generate Quotation');

// 4. Remove 2nd and 3rd option cards
const gaStart = '{/* 2nd Option: GA drawing Quotation Card */}';
const aiStart = '{/* AI Generator / Proforma Sheet Output */}';

const idx1 = content.indexOf(gaStart);
const idx2 = content.indexOf(aiStart);

if (idx1 !== -1 && idx2 !== -1) {
    content = content.substring(0, idx1) + content.substring(idx2);
}

// Also remove the location effect that changes activeQuotationType
const locEffectRegex = /useEffect\(\(\) => \{\s*if \(location === "\/quotations\/handmade"[\s\S]*?\}, \[location, activeQuotationType\]\);/g;
content = content.replace(locEffectRegex, '');

fs.writeFileSync(filePath, content, 'utf8');
console.log('File updated successfully.');
