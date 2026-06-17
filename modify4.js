const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Remove automatic generation on load
const autoGenBlock = `    if (typeToGenerate && fileName) {
      setTimeout(() => {
        generateQuotationForType(typeToGenerate!, fileName);
      }, 100);
    }`;

content = content.replace(autoGenBlock, `    // Automatic generation removed based on user request.
    // if (typeToGenerate && fileName) {
    //   setTimeout(() => {
    //     generateQuotationForType(typeToGenerate!, fileName);
    //   }, 100);
    // }`);

// 2. Replace [ASSUMED] with [NA] globally
content = content.replace(/\[ASSUMED\]/g, '[NA]');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Modifications for initial state and [NA] applied.');
