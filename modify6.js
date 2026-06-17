const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. fileSteps replacements
content = content.replace(
  '`   [✓] Plan length extracted: ${isRes ? 20 : (type === "handmade" ? 42 : type === "ga" ? 81.5 : 80)}m`,',
  '`   [✓] Plan length extracted: ${isRes ? 20 : (type === "handmade" ? 60 : type === "ga" ? 81.5 : 80)}m`,'
);

content = content.replace(
  '`   [✓] Plan width extracted: ${isRes ? 10 : (type === "handmade" ? 18 : type === "ga" ? 29.3 : 60)}m`,',
  '`   [✓] Plan width extracted: ${isRes ? 10 : (type === "handmade" ? 24 : type === "ga" ? 29.3 : 60)}m`,'
);

content = content.replace(
  '`   [✓] Floor-to-floor / eave height: ${isRes ? 3.0 : (type === "handmade" ? 21 : type === "ga" ? 12 : 8.5)}m`,',
  '`   [✓] Floor-to-floor / eave height: ${isRes ? 3.0 : (type === "handmade" ? 7.5 : type === "ga" ? 12 : 8.5)}m`,'
);

content = content.replace(
  '`   [✓] Built-up area: ${isRes ? 4306 : (type === "handmade" ? 8137 : type === "ga" ? 25704 : 51667)} Sq Ft`,',
  '`   [✓] Built-up area: ${isRes ? 4306 : (type === "handmade" ? 15500 : type === "ga" ? 25704 : 51667)} Sq Ft`,'
);

// 2. Client Name Replacement
content = content.replace(
  'type === "handmade" ? "M/S Brisson" :',
  'type === "handmade" ? "Bharat Agro Processing, Kopargaon" :'
);

// 3. Expected Dimensions Replacement
content = content.replace(
  'const expectedL = isRes ? 20 : (type === "handmade" ? 42 : type === "ga" ? 81.5 : 80);',
  'const expectedL = isRes ? 20 : (type === "handmade" ? 60 : type === "ga" ? 81.5 : 80);'
);

content = content.replace(
  'const expectedW = isRes ? 10 : (type === "handmade" ? 18 : type === "ga" ? 29.3 : 60);',
  'const expectedW = isRes ? 10 : (type === "handmade" ? 24 : type === "ga" ? 29.3 : 60);'
);

content = content.replace(
  'const expectedH = isRes ? 3.0 : (type === "handmade" ? 21 : type === "ga" ? 12 : 8.5);',
  'const expectedH = isRes ? 3.0 : (type === "handmade" ? 7.5 : type === "ga" ? 12 : 8.5);'
);

// 4. resolvedInsul replacement
// Inside the `} else if (type === "handmade") {` block
content = content.replace(
  `          } else if (type === "handmade") {
            resolvedCivilScope = false;
            resolvedMezzSqm = 0;
            resolvedInsul = false;
          }`,
  `          } else if (type === "handmade") {
            resolvedCivilScope = false;
            resolvedMezzSqm = 0;
            resolvedInsul = true;
          }`
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Modified Quotations correctly.');
