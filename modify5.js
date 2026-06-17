const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// The route-matching useEffect is around line 1748. It has:
//     if (location === "/quotations/handmade" && activeQuotationType !== "handmade") {
//       loadQuotationType("handmade");
//       ...
// We should replace this entire useEffect to do nothing on mount regarding quotation data loading.
// Actually, since this component doesn't need to auto-load mock data anymore, we can just wipe out this useEffect.

const useEffectPattern = /useEffect\(\(\) => \{\n\s*let typeToGenerate[\s\S]*?\}, \[location, activeQuotationType\]\);/;

if (useEffectPattern.test(content)) {
    content = content.replace(useEffectPattern, '// Auto-load useEffect removed to prevent mock data display.');
}

// Also, the state 'activeQuotationType' shouldn't default to "handmade", it should be null.
content = content.replace(
    'useState<"handmade" | "ga" | "pif" | "ai" | null>("handmade")',
    'useState<"handmade" | "ga" | "pif" | "ai" | null>(null)'
);

// We should also make sure `quoteResult` is completely null on load.
// It already is: useState<QuoteResult | null>(null);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Removed auto-load logic completely.');
