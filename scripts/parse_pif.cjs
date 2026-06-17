const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

try {
  const filePath = path.resolve('d:/arkoo_code/PIF-1831-Rishi Vashi - R0.xlsx');
  console.log('Reading file from:', filePath);
  const workbook = XLSX.readFile(filePath);
  
  console.log('Sheets found:', workbook.SheetNames);
  
  let output = '';
  
  workbook.SheetNames.forEach(sheetName => {
    output += `\n--- Sheet: ${sheetName} ---\n`;
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    // Format rows
    data.forEach((row, index) => {
      if (row.some(cell => cell !== null && cell !== undefined && cell !== '')) {
        output += `${index}: ` + row.map(c => c === undefined ? '' : c).join(' | ') + '\n';
      }
    });
  });
  
  fs.writeFileSync('d:/arkoo_code/temp_pif_text.txt', output, 'utf8');
  console.log('Successfully wrote PIF text to temp_pif_text.txt');
} catch (error) {
  console.error('Error parsing excel:', error);
}
