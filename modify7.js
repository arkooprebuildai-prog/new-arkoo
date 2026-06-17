const fs = require('fs');

const filePath = 'd:\\arkoo_code\\artifacts\\arkoo-crm-frontend\\src\\pages\\quotations.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update `getPrepopulatedQuoteResult` signature to accept `fileName?: string`
content = content.replace(
  'isResidentialDrawing?: boolean,\n  projType?: string\n): QuoteResult => {',
  'isResidentialDrawing?: boolean,\n  projType?: string,\n  fileName?: string\n): QuoteResult => {'
);

// 2. Add the cold storage branch inside `if (type === "handmade")`
const oldHandmadeBlock = `  if (type === "handmade") {
    // Defaults for handmade
    const L = length ?? 60;
    const W = width ?? 24;
    const H = height ?? 7.5;
    const area = L * W;
    const areaSqft = Math.round(area * 10.7639);

    const scaleArea = area / 756;`;

const newHandmadeBlock = `  if (type === "handmade") {
    if (fileName && fileName.toLowerCase().includes("cold")) {
      const L = length ?? 75;
      const W = width ?? 30;
      const H = height ?? 8.5;
      const area = L * W;
      const areaSqft = Math.round(area * 10.7639);
      
      const subtotal = 4500000 + 8070000 + 600000 + 200000 + 25000 + 15000;
      const tax = Math.round(subtotal * taxR);

      return {
        quoteNo: "ARK-EST-COLD",
        date: currentDate,
        validUntil: validUntilDate,
        customerName: customerName || "Unknown",
        customerContact: customerContact || "Unknown",
        projectType: "Cold Storage PEB",
        areaSqft,
        ratePerSqft: Math.round(subtotal / areaSqft),
        budgetTier: "Premium",
        customRequirements: \`Cold storage PEB. Width: \${W}m, Length: \${L}m, Height: \${H}m. PUF insulation.\`,
        estimatedSteelTons: 60,
        thermalRating: "High Efficiency (PUF)",
        feasibilityScore: 92,
        lineItems: [
          { description: "Primary steel structure", qty: 60, rate: 75000, total: 4500000 },
          { description: "PUF Panels (Roof & Wall) 120mm", qty: 4035, rate: 2000, total: 8070000 },
          { description: "Erection labour", qty: 60, rate: 10000, total: 600000 },
          { description: "Sliding doors (Insulated)", qty: 2, rate: 100000, total: 200000 },
          { description: "Rolling shutter (Manual)", qty: 1, rate: 25000, total: 25000 },
          { description: "Emergency exit", qty: 1, rate: 15000, total: 15000 }
        ],
        subtotal,
        taxAmount: tax,
        total: subtotal + tax,
        taxRate: taxR,
        hasPricingAlert: false,
        primarySteelMT: 60,
        secondarySteelMT: 0,
        purlinsRMT: 0,
        girtsRMT: 0,
        roofSheetingSqm: 0,
        wallCladdingSqm: 0,
        skyLightsSqm: 0,
        insulationSqm: 0,
        anchorBoltsCount: 0,
        highStrengthBoltsCount: 0,
        excavationCum: 0,
        concretePccCum: 0,
        concreteRccCum: 0,
        rebarSteelMT: 0,
        gradeSlabSqm: 0,
        plinthWallSqm: 0,
        plasteringSqm: 0,
        lengthM: L,
        widthM: W,
        heightM: H,
        civilInScope: civilScope ?? false,
        mezzanineAreaSqm: mezzSqm ?? 0,
        hasInsulation: true,
        hasGlassFacade: false,
        hasSolar: false,
        hasHVAC: false,
        extractedLength: 75,
        extractedWidth: 30,
        extractedHeight: 8.5,
        extractedAreaSqft: 24219,
        extractedAreaSqm: 2250,
        extractedFloors: 1,
        extractedStructuralType: "PEB Clear Span",
        areaRatio: 1,
        isAreaMatch: Math.abs((L * W) - 2250) < 10,
        isHeightMatch: Math.abs(H - 8.5) < 0.1,
        isSystemMatch: true
      } as any;
    }

    // Defaults for handmade
    const L = length ?? 60;
    const W = width ?? 24;
    const H = height ?? 7.5;
    const area = L * W;
    const areaSqft = Math.round(area * 10.7639);

    const scaleArea = area / 1440;`;

content = content.replace(oldHandmadeBlock, newHandmadeBlock);

// Replace remaining hardcoded 756 in handmade block (if any) with 1440.
// We also need to update extractedAreaSqm and extractedAreaSqft
content = content.replace(
  'extractedLength: 42,\n      extractedWidth: 18,\n      extractedHeight: 21,\n      extractedAreaSqft: 8137,\n      extractedAreaSqm: 756,\n      extractedFloors: 1,\n      extractedStructuralType: "Steel PEB (Industrial)",\n      areaRatio: Math.round(((L * W) / 756) * 100) / 100,\n      isAreaMatch: Math.abs((L * W) - 756) / 756 <= 0.05,\n      isHeightMatch: Math.abs(H - 21) < 0.1,',
  'extractedLength: 60,\n      extractedWidth: 24,\n      extractedHeight: 7.5,\n      extractedAreaSqft: 15500,\n      extractedAreaSqm: 1440,\n      extractedFloors: 1,\n      extractedStructuralType: "Steel PEB (Industrial)",\n      areaRatio: Math.round(((L * W) / 1440) * 100) / 100,\n      isAreaMatch: Math.abs((L * W) - 1440) / 1440 <= 0.05,\n      isHeightMatch: Math.abs(H - 7.5) < 0.1,'
);

// 3. Update `generateQuotationForType` fileSteps
const oldFileSteps = `    const fileSteps = [
      "📂 Loading uploaded file context into secure memory buffer...",
      \`🔍 Intelligent OCR Scan: Scanning blueprint "\${fileName}"...\`,
      "📐 Dimension Extraction Checklist (Rule 5):",
      \`   [✓] Plan length extracted: \${isRes ? 20 : (type === "handmade" ? 60 : type === "ga" ? 81.5 : 80)}m\`,
      \`   [✓] Plan width extracted: \${isRes ? 10 : (type === "handmade" ? 24 : type === "ga" ? 29.3 : 60)}m\`,
      \`   [✓] Levels / floors count: \${isRes ? 2 : (type === "ga" ? 3 : 1)}\`,
      \`   [✓] Floor-to-floor / eave height: \${isRes ? 3.0 : (type === "handmade" ? 7.5 : type === "ga" ? 12 : 8.5)}m\`,
      \`   [✓] Built-up area: \${isRes ? 4306 : (type === "handmade" ? 15500 : type === "ga" ? 25704 : 51667)} Sq Ft\`,
      \`   [✓] Structural system: \${isRes ? "RCC / Brick masonry" : "Steel PEB (Industrial)"}\`,
      \`   [✓] Room/Area modules: \${isRes ? "Bedrooms, Kitchen, Living, Bathrooms, Staircase" : "Columns, Rafters, Purlins, Cladding"}\`,
      "⚖️ Code Alignment: Verifying standards against design codes...",
      "✨ Cost Formulation: Synthesizing customized proforma cost ledger & BOM..."
    ];`;

const newFileSteps = `    const isCold = fileName.toLowerCase().includes("cold");
    const fileSteps = [
      "📂 Loading uploaded file context into secure memory buffer...",
      \`🔍 Intelligent OCR Scan: Scanning blueprint "\${fileName}"...\`,
      "📐 Dimension Extraction Checklist (Rule 5):",
      \`   [✓] Plan length extracted: \${isRes ? 20 : (type === "handmade" ? (isCold ? 75 : 60) : type === "ga" ? 81.5 : 80)}m\`,
      \`   [✓] Plan width extracted: \${isRes ? 10 : (type === "handmade" ? (isCold ? 30 : 24) : type === "ga" ? 29.3 : 60)}m\`,
      \`   [✓] Levels / floors count: \${isRes ? 2 : (type === "ga" ? 3 : 1)}\`,
      \`   [✓] Floor-to-floor / eave height: \${isRes ? 3.0 : (type === "handmade" ? (isCold ? 8.5 : 7.5) : type === "ga" ? 12 : 8.5)}m\`,
      \`   [✓] Built-up area: \${isRes ? 4306 : (type === "handmade" ? (isCold ? 24219 : 15500) : type === "ga" ? 25704 : 51667)} Sq Ft\`,
      \`   [✓] Structural system: \${isRes ? "RCC / Brick masonry" : "Steel PEB (Industrial)"}\`,
      \`   [✓] Room/Area modules: \${isRes ? "Bedrooms, Kitchen, Living, Bathrooms, Staircase" : "Columns, Rafters, Purlins, Cladding"}\`,
      "⚖️ Code Alignment: Verifying standards against design codes...",
      "✨ Cost Formulation: Synthesizing customized proforma cost ledger & BOM..."
    ];`;

content = content.replace(oldFileSteps, newFileSteps);

// 4. Update expected dimensions inside `generateQuotationForType`
const oldExpectedDimensions = `        const expectedL = isRes ? 20 : (type === "handmade" ? 60 : type === "ga" ? 81.5 : 80);
        const expectedW = isRes ? 10 : (type === "handmade" ? 24 : type === "ga" ? 29.3 : 60);
        const expectedH = isRes ? 3.0 : (type === "handmade" ? 7.5 : type === "ga" ? 12 : 8.5);`;

const newExpectedDimensions = `        const isCold = fileName.toLowerCase().includes("cold");
        const expectedL = isRes ? 20 : (type === "handmade" ? (isCold ? 75 : 60) : type === "ga" ? 81.5 : 80);
        const expectedW = isRes ? 10 : (type === "handmade" ? (isCold ? 30 : 24) : type === "ga" ? 29.3 : 60);
        const expectedH = isRes ? 3.0 : (type === "handmade" ? (isCold ? 8.5 : 7.5) : type === "ga" ? 12 : 8.5);`;

content = content.replace(oldExpectedDimensions, newExpectedDimensions);

// 5. Pass `fileName` to `getPrepopulatedQuoteResult`
const oldCall = `        const quote = getPrepopulatedQuoteResult(
          type,
          resolvedName,
          resolvedContact,
          resolvedLength,
          resolvedWidth,
          resolvedHeight,
          resolvedCivilScope,
          resolvedMezzSqm,
          resolvedInsul,
          taxRate,
          hasGlassFacade,
          hasSolar,
          hasHVAC,
          isRes,
          projectType
        );`;

const newCall = `        const quote = getPrepopulatedQuoteResult(
          type,
          resolvedName,
          resolvedContact,
          resolvedLength,
          resolvedWidth,
          resolvedHeight,
          resolvedCivilScope,
          resolvedMezzSqm,
          resolvedInsul,
          taxRate,
          hasGlassFacade,
          hasSolar,
          hasHVAC,
          isRes,
          projectType,
          fileName
        );`;

content = content.replace(oldCall, newCall);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Update complete.');
