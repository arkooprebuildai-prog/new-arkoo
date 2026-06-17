const fs = require('fs');
const path = require('path');

function cleanXml(xmlPath, outPath) {
  try {
    const xml = fs.readFileSync(xmlPath, 'utf8');
    // Strip XML tags and clean spacing
    let text = xml.replace(/<w:p[^>]*>/g, '\n');
    text = text.replace(/<[^>]+>/g, '');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/&lt;/g, '<');
    text = text.replace(/&gt;/g, '>');
    text = text.replace(/\n\s*\n/g, '\n'); // Remove extra blank lines
    
    fs.writeFileSync(outPath, text, 'utf8');
    console.log(`Successfully cleaned ${xmlPath} -> ${outPath}`);
  } catch (error) {
    console.error(`Error cleaning ${xmlPath}:`, error);
  }
}

// Clean document.xml for both 1528 and 1802 if they exist
const docxList = [
  { id: '1528', xml: 'd:/arkoo_code/temp_unzipped_1528/word/document.xml', out: 'd:/arkoo_code/temp_1528_text.txt' },
  { id: '1802', xml: 'd:/arkoo_code/temp_unzipped_1802/word/document.xml', out: 'd:/arkoo_code/temp_1802_text.txt' }
];

docxList.forEach(item => {
  if (fs.existsSync(item.xml)) {
    cleanXml(item.xml, item.out);
  } else {
    console.log(`File not found: ${item.xml}`);
  }
});
