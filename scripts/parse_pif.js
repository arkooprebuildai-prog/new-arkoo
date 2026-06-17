import XLSX from 'xlsx';
import path from 'path';

try {
  const filePath = path.resolve('d:/arkoo_code/PIF-1831-Rishi Vashi - R0.xlsx');
  console.log('Reading file from:', filePath);
  const workbook = XLSX.readFile(filePath);
  
  console.log('Sheets found:', workbook.SheetNames);
  
  workbook.SheetNames.forEach(sheetName => {
    console.log(`\n--- Sheet: ${sheetName} ---`);
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    // Print first 500 rows
    data.slice(0, 500).forEach((row, index) => {
      if (row.some(cell => cell !== null && cell !== undefined && cell !== '')) {
        console.log(`${index}:`, row.map(c => c === undefined ? '' : c).join(' | '));
      }
    });
  });
} catch (error) {
  console.error('Error parsing excel:', error);
}
