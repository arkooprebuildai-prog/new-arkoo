const fs = require('fs');
const { PDFParse } = require('pdf-parse');
const path = require('path');

async function parsePdf(filePath) {
  try {
    const resolvedPath = path.resolve(filePath);
    console.log(`\n========================================`);
    console.log(`Parsing PDF: ${resolvedPath}`);
    console.log(`========================================`);
    const dataBuffer = fs.readFileSync(resolvedPath);
    const parser = new PDFParse({ data: dataBuffer });
    const result = await parser.getText();
    
    console.log(`Total Pages:`, result.pages.length);
    console.log(`Text Content (first 4000 chars):`);
    console.log(result.text.slice(0, 4000));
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
