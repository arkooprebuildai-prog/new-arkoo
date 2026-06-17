const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

const targetStr = '{/* AI Generator / Proforma Sheet Output */}';
content = content.replace(targetStr, '</div>\n\n          ' + targetStr);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed missing div closing tag.');
