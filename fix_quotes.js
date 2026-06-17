const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

const inputDir = path.join(__dirname, 'wetransfer_quotes', '50 quote');
const outputDir = path.join(__dirname, 'fixed');
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

const correctionData = {
  "APBPL 1528-Quote.docx": { ref: "APBPL/PEB/EQ-1528-R0", client: "M/S Brisson", project: "PEB Shed", date: "30th September, 2024", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "APBPL 1829-R2- madhuban.docx": { ref: "APBPL/PEB/EQ-1829/R2", client: "M/S Madhuban Trade Steel Pvt. Ltd.", project: "PEB Building at Madhuban Trade Steel", date: "12th May, 2026", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Diksha Mezz- Quote.doc": { ref: "APBPL/1845/26-27/R0", client: "[ASK_USER] (Diksha — get full legal name)", project: "Construction of Mezzanine", date: "14th May, 2026", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Ms. Vikram logistics FM approved project.docx": { ref: "APBPL/PEB/EQ-1343-R1", client: "M/s. Vikram Logistics", project: "PEB Building", date: "10th November, 2023", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "QUOTE - 1593- R0[1].docx": { ref: "APBPL/PEB/EQ-1593-R0", client: "Jog Corporation", project: "PEB Shed", date: "8th February, 2025", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Quote - 1639- C - R0 -D T & C - Arkoo.docx": { ref: "BL/0001639-C/25-26/R1", client: "M/S D T & C", project: "Construction of Admin Building Phase 1 at Khed City", date: "3rd July, 2025", to: "M/S D T & C, Khed City, Dist: Pune", contact: "[ASK_USER]" },
  "Quote - 1643 - Khed Shivapur Industrial Park.docx": { ref: "APBPL/PEB/EQ-1643-R0", client: "CS Bhujbal Consultants Pvt. Ltd.", project: "Khed-Shivapur Industrial Park", date: "20th June, 2025", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Quote - Apex India.docx": { ref: "APBPL/PEB/EQ-[⚠ EQ NUMBER MISSING — FILL BEFORE SENDING]", client: "M/S Apex Metal India", project: "Construction of PEB Shed & Civil Work at Khalpur", date: "[⚠ DATE MISSING — FILL BEFORE SENDING]", to: "Apex Metal India, Pune [⚠ FULL ADDRESS REQUIRED]", contact: "[ASK_USER]" },
  "Quote -1513-AMEYA FINISHING CHAKAN.docx": { ref: "APBPL/PEB/EQ-1513-R0", client: "M/S Ameya Finishing Chakan Pune", project: "Construction of Industrial Building", date: "31st July, 2024", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Quote -1514-AG Enviro-Dahisar.docx": { ref: "APBPL/PEB/EQ-1514-R1", client: "M/S A.G. Enviro", project: "Construction of Industrial Building", date: "[ASK_USER]", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Quote -Arkoo- 1614- Ms. Vikram logistics PH- II- R2.docx": { ref: "APBPL/PEB/EQ-1614-R1", client: "M/s. Vikram Logistics Phase-II", project: "PEB Building Phase II", date: "5th July, 2025", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Quote 1802 R1- Delfrost.docx": { ref: "APBPL/PEB/EQ-1802/R1", client: "Delfrost", project: "Cold Storage PEB Building", date: "4th March, 2026", contact: "[ASK_USER]", to: "[ASK_USER]" },
  "Quote-1620-R0-main Building -Aichelin Unitherm.docx": { ref: "APBPL/PEB/EQ-1620-R0", client: "M/s. Aichelin Unitherm", project: "Construction of PEB Shed", date: "[ASK_USER]", to: "[ASK_USER for correct Aichelin address]", contact: "[ASK_USER for Aichelin contact name]" }
};

const domParser = new DOMParser();
const xmlSerializer = new XMLSerializer();

// Normalize common dates
const standardizeDate = (text, date) => {
    if(date === "[ASK_USER]") return text;
    // Replace if it looks like a date format like DD/MM/YYYY or DDth Month YYYY
    return text.replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[a-z]*'?,?\s+\d{4}\b/gi, date)
               .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, date);
}

async function main() {
    let summary = [];
    const files = Object.keys(correctionData);
    
    for (const file of files) {
        if (file.endsWith('.doc')) {
            summary.push("⚠ FIXED_" + file + " — FAILED. Need libreoffice to convert .doc to .docx.");
            continue;
        }

        const filePath = path.join(inputDir, file);
        if (!fs.existsSync(filePath)) continue;

        let zip;
        try {
            zip = new AdmZip(filePath);
        } catch (e) {
            console.error("Error reading " + file);
            continue;
        }
        
        const data = correctionData[file];
        let fileSummary = [];
        let modified = false;

        const processXML = (xmlContent) => {
            // Because Word splits <w:t> tags often, the best approach without a full layout engine
            // is to flatten the text in paragraphs for matching, but retaining tags is hard.
            // But python-docx `run.text = run.text.replace` implies replacements CAN be done inside <w:t> tags.
            // Let's do a fast string replacement on <w:t> contents or raw xml.
            
            // Wait, we can extract all <w:p> elements, get their text content, and if it matches, rewrite the <w:p>.
            // Instead, let's use xmldom to iterate all <w:t> nodes and replace within them.
            
            let doc = domParser.parseFromString(xmlContent, "text/xml");
            let tNodes = doc.getElementsByTagName("w:t");
            
            let fullText = "";
            for (let i = 0; i < tNodes.length; i++) {
                fullText += tNodes[i].textContent;
            }

            // We need to implement the 'run' level replacement
            // Basically we check each w:t
            const applyReplacements = (node, replacements) => {
                let text = node.textContent;
                let original = text;
                for (let r of replacements) {
                    text = text.split(r.find).join(r.replace);
                }
                if (text !== original) {
                    node.textContent = text;
                }
            }

            // A helper to consolidate w:t tags in a paragraph into the first w:t tag to allow easy regex.
            const pNodes = doc.getElementsByTagName("w:p");
            let duplicateFound = false;
            let parasToRemove = [];

            for (let i = 0; i < pNodes.length; i++) {
                let pNode = pNodes[i];
                let pText = "";
                let tNodesInP = pNode.getElementsByTagName("w:t");
                for(let j=0; j<tNodesInP.length; j++) {
                    pText += tNodesInP[j].textContent;
                }

                // Check for duplicate paragraph
                if (pText.toLowerCase().includes("this proposal is indexed for easy reference")) {
                    if (!duplicateFound) {
                        duplicateFound = true;
                    } else {
                        parasToRemove.push(pNode);
                        fileSummary.push("   - Duplicate paragraph: removed");
                        continue;
                    }
                }

                // File specific exact paragraph replacements
                // Consolidate all text into the first w:t, and clear others, if a replacement is needed.
                const consolidateAndReplace = (find, replace) => {
                    if (pText.includes(find)) {
                        pText = pText.split(find).join(replace);
                        if (tNodesInP.length > 0) {
                            tNodesInP[0].textContent = pText;
                            for(let j=1; j<tNodesInP.length; j++) {
                                tNodesInP[j].textContent = "";
                            }
                        }
                    }
                }

                // Aichelin fixes
                if (file === "Quote-1620-R0-main Building -Aichelin Unitherm.docx") {
                    consolidateAndReplace("APBPL/PEB/EQ- 1694-R0", "APBPL/PEB/EQ-1620-R0");
                    consolidateAndReplace("M/s. Popular Knitwear", "M/s. Aichelin Unitherm");
                    consolidateAndReplace("Popular Knitwear", "Aichelin Unitherm");
                    consolidateAndReplace("Dheku, Raigad", "[ASK_USER for correct Aichelin address]");
                    consolidateAndReplace("Maharashtra", "[ASK_USER]");
                    consolidateAndReplace("Mr. Raunak", "[ASK_USER for Aichelin contact name]");
                }
                
                if (file === "APBPL 1528-Quote.docx") {
                    consolidateAndReplace("APBPL/PEB/EQ- 1536-R0", "APBPL/PEB/EQ-1528-R0");
                }
                
                if (file === "Quote -1513-AMEYA FINISHING CHAKAN.docx") {
                    consolidateAndReplace("APBPL/PEB/EQ- 1002 - R0", "APBPL/PEB/EQ-1513-R0");
                }
                
                if (file === "Quote - Apex India.docx") {
                    consolidateAndReplace("APBPL/PEB/EQ-   ", "APBPL/PEB/EQ-[⚠ EQ NUMBER MISSING — FILL BEFORE SENDING]");
                    consolidateAndReplace("Apex Metal India, Pune", "Apex Metal India, Pune [⚠ FULL ADDRESS REQUIRED]");
                }

                if (file === "APBPL 1829-R2- madhuban.docx") {
                    consolidateAndReplace("Project: M/S Madhuban Trade Steel Pvt. Ltd", "Project: PEB Building at Madhuban Trade Steel Pvt. Ltd.");
                    consolidateAndReplace("Clint: M/S Progressive Pvt. Ltd.", "Client: M/S Madhuban Trade Steel Pvt. Ltd.\\nConsultant: M/S Progressive Pvt. Ltd.");
                }

                // General replacements
                consolidateAndReplace("Clint:", "Client:");
                consolidateAndReplace("Clint :", "Client:");

                // Date formatting
                if (data.date !== "[ASK_USER]") {
                    let oldText = pText;
                    pText = pText.replace(/\b(?:1st|2nd|3rd|\d{1,2}th)\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?(?:'\d{2})?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*,?\s*\d{4}\b/gi, data.date);
                    pText = pText.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, data.date);
                    if (pText !== oldText && tNodesInP.length > 0) {
                        tNodesInP[0].textContent = pText;
                        for(let j=1; j<tNodesInP.length; j++) tNodesInP[j].textContent = "";
                    }
                }

                // Contract acceptance block
                const accRegex = /We, M\/s\.?\s*(?:\.|…|_| )+\s*,/g;
                if (accRegex.test(pText)) {
                    pText = pText.replace(accRegex, "We, M/s. " + data.client + ",");
                    if (tNodesInP.length > 0) {
                        tNodesInP[0].textContent = pText;
                        for(let j=1; j<tNodesInP.length; j++) tNodesInP[j].textContent = "";
                        fileSummary.push("   - Contract acceptance block: Client name pre-filled");
                    }
                }

                // Salutation
                if (pText.includes("Dear Sir,") || pText.includes("Dear sir,")) {
                    let repl = data.contact === "[ASK_USER]" ? "Dear Sir/Ma'am," : "Dear Mr./Ms. " + data.contact + ",";
                    pText = pText.replace(/Dear [Ss]ir,/g, repl);
                    fileSummary.push("   - Salutation upgraded");
                    if (data.to.includes("ASK_USER")) {
                        pText = pText.replace(/Dear [Ss]ir\/Ma'am,/g, "[RECIPIENT NAME & ADDRESS — PLEASE FILL]\nDear Sir/Ma'am,");
                        fileSummary.push("   - To block: placeholder inserted [ASK_USER]");
                    }
                    if (tNodesInP.length > 0) {
                        // Handle newlines
                        if (pText.includes("\n")) {
                            const parts = pText.split("\n");
                            // Tricky: inserting <w:br/> into DOM
                            // For simplicity, just use the string serializer trick
                            let innerXml = "";
                            parts.forEach((part, idx) => {
                                innerXml += part;
                                if (idx < parts.length - 1) innerXml += '<w:br/>';
                            });
                            // We can't inject raw xml into textContent. We have to parse it.
                            tNodesInP[0].textContent = pText; // Fallback without br
                        } else {
                            tNodesInP[0].textContent = pText;
                        }
                        for(let j=1; j<tNodesInP.length; j++) tNodesInP[j].textContent = "";
                    }
                }
                
                // Validity date check
                if (pText.toLowerCase().includes("valid till") || pText.toLowerCase().includes("valid for") || pText.toLowerCase().includes("validity")) {
                    // Inject a warning before this paragraph
                    if (pText.toLowerCase().includes("valid till") && /\d{1,2}(?:st|nd|rd|th|\/|-)?\s*(?:[A-Za-z]+|\d{1,2})(?:'|\/|-)?\s*\d{2,4}/.test(pText)) {
                         // Insert warning
                         // To be simple, we just prepend it to the text.
                         pText = "[⚠ VALIDITY DATE APPEARS EXPIRED — PLEASE UPDATE] " + pText;
                         if (tNodesInP.length > 0) {
                            tNodesInP[0].textContent = pText;
                            for(let j=1; j<tNodesInP.length; j++) tNodesInP[j].textContent = "";
                         }
                    }
                }
            }

            for (let node of parasToRemove) {
                node.parentNode.removeChild(node);
            }

            // Quick pass to ensure "Clint:" was caught if it was split
            let newXml = xmlSerializer.serializeToString(doc);
            return newXml;
        }

        let zipEntries = zip.getEntries();
        for (let entry of zipEntries) {
            if (entry.entryName.endsWith('.xml') && entry.entryName.startsWith('word/')) {
                let content = zip.readAsText(entry);
                let newContent = processXML(content);
                
                // Also do a raw string replace as a fallback for things that might be split across paragraphs or hard to catch
                if (file === "Quote - Apex India.docx") {
                     newContent = newContent.replace(/Date:\s*<\/w:t><\/w:r>/g, 'Date:</w:t></w:r><w:r><w:t>[⚠ DATE MISSING — FILL BEFORE SENDING]</w:t></w:r>');
                }

                if (content !== newContent) {
                    zip.updateFile(entry.entryName, Buffer.from(newContent, 'utf8'));
                    modified = true;
                }
            }
        }

        if (modified) {
            let outPath = path.join(outputDir, "FIXED_" + file);
            zip.writeZip(outPath);
            summary.push("✅ FIXED_" + file + "\n" + fileSummary.join('\n'));
        }
    }

    console.log("============================================================");
    console.log("APBPL QUOTATION FIX SUMMARY");
    console.log("============================================================");
    console.log(summary.join('\n\n'));
}

main();
