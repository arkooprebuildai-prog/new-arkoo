import fs from 'fs';
import pdf from 'pdf-parse';
import path from 'path';

async function parsePdf(filePath) {
  try {
    const resolvedPath = path.resolve(filePath);
    console.log(`\n========================================`);
    console.log(`Parsing PDF: ${resolvedPath}`);
    console.log(`========================================`);
    const dataBuffer = fs.readFileSync(resolvedPath);
    const data = await pdf(dataBuffer);
    
    console.log(`Metadata:`, data.info);
    console.log(`Total Pages:`, data.numpages);
    console.log(`Text Content (first 2000 chars):`);
    console.log(data.text.slice(0, 4000));
  } catch (error) {
    console.error(`Error parsing PDF ${filePath}:`, error);
  }
}

async function run() {
  await parsePdf('d:/arkoo_code/For PEB.pdf');
  await parsePdf('d:/arkoo_code/Layout.pdf');
  await parsePdf('d:/arkoo_code/wetransfer_quotes/50 quote/Quote - 1665  - Shed at Congo.pdf');
}

run();
