const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Remove "Client Source" block entirely.
const sourceSelectStart = content.indexOf('{/* Source select */}');
const fieldsStart = content.indexOf('{/* Fields */}');
if (sourceSelectStart !== -1 && fieldsStart !== -1) {
    // Also remove the "Client Source" header buttons
    const clientSourceLabel = content.lastIndexOf('<div className="space-y-2">', sourceSelectStart);
    if (clientSourceLabel !== -1) {
        content = content.substring(0, clientSourceLabel) + content.substring(fieldsStart + '{/* Fields */}\n'.length);
    }
}

// 2. Move "Structural Type" block.
const projTypeStartStr = '<div className="space-y-2">\n                  <Label htmlFor="proj-type">Structural Type</Label>';
const projTypeEndStr = '</Select>\n                </div>';
const pIdx1 = content.indexOf(projTypeStartStr);
const pIdx2 = content.indexOf(projTypeEndStr, pIdx1);

if (pIdx1 !== -1 && pIdx2 !== -1) {
    const projTypeBlock = content.substring(pIdx1, pIdx2 + projTypeEndStr.length);
    // Remove it from its original place
    content = content.substring(0, pIdx1) + content.substring(pIdx2 + projTypeEndStr.length);

    // Insert it after the Email Address block grid.
    const insertionPoint = content.indexOf('</CardContent>\n            </Card>\n\n            {/* Engineering & Project Inputs */}');
    if (insertionPoint !== -1) {
        content = content.substring(0, insertionPoint) + '  ' + projTypeBlock + '\n              ' + content.substring(insertionPoint);
    }
}

// 3. Rename "Engineering & Project Inputs" to "Optional Engineering & Project Inputs"
content = content.replace(
    'Engineering & Project Inputs',
    'Optional Engineering & Project Inputs'
);

content = content.replace(
    '<CardDescription>Configure prefab and fabrication metrics.</CardDescription>',
    '<CardDescription>Configure optional prefab metrics. If left blank or mismatched, values will be extracted from the uploaded document.</CardDescription>'
);

// 4. Emphasize "Upload Project Document" is mandatory.
content = content.replace(
    '<CardTitle className="text-sm font-extrabold tracking-tight">Upload Project Document</CardTitle>',
    '<CardTitle className="text-sm font-extrabold tracking-tight">Upload Project Document <span className="text-rose-500">*</span></CardTitle>'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('UI rearranged successfully.');
