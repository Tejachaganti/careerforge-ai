"use strict";

const zlib = require("zlib");

// -----------------------------------------------------------------------------
// 1. CRC-32 & ZIP ARCHIVE GENERATION FOR DOCX (OpenXML)
// -----------------------------------------------------------------------------
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[i] = c;
}

function computeCrc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xff];
  }
  return (~crc) >>> 0;
}

function createZipArchive(files) {
  const localHeaders = [];
  const centralDirs = [];
  let offset = 0;

  for (const file of files) {
    const data = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content, "utf8");
    const pathBuf = Buffer.from(file.path, "utf8");
    const crc = computeCrc32(data);
    const compressed = zlib.deflateRawSync(data);

    // Local Header (30 bytes + path length)
    const localHeader = Buffer.alloc(30 + pathBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // Deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(pathBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    pathBuf.copy(localHeader, 30);

    localHeaders.push(localHeader, compressed);

    // Central Directory Header (46 bytes + path length)
    const centralHeader = Buffer.alloc(46 + pathBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(pathBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    pathBuf.copy(centralHeader, 46);

    centralDirs.push(centralHeader);

    offset += localHeader.length + compressed.length;
  }

  const centralDirStart = offset;
  const centralDirBuf = Buffer.concat(centralDirs);
  const centralDirSize = centralDirBuf.length;

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(centralDirStart, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localHeaders, centralDirBuf, eocd]);
}

// -----------------------------------------------------------------------------
// 2. STRUCTURED RESUME DATA EXTRACTOR & GROUNDING NORMALIZER
// -----------------------------------------------------------------------------
function extractStructuredResume({ resume, userProfile, application }) {
  const parsed = resume?.parsedData || {};
  const personal = userProfile?.personal || userProfile || {};

  const name =
    personal.name ||
    parsed.contact?.name ||
    resume?.title?.replace(/\.[^/.]+$/, "") ||
    "Candidate";

  const contact = {
    email: personal.email || parsed.contact?.email || "",
    phone: personal.phone || parsed.contact?.phone || "",
    location: personal.location || userProfile?.location || "",
    linkedin: personal.linkedin || parsed.contact?.linkedin || "",
    github: personal.github || parsed.contact?.github || "",
  };

  // Factual Skills
  const skills = {
    languages: parsed.skills?.languages || [],
    frameworks: parsed.skills?.frameworks || [],
    databases: parsed.skills?.databases || [],
    cloudDevops: parsed.skills?.cloud_devops || [],
    allSkills: parsed.skills?.allSkills || userProfile?.skills || [],
  };

  // Factual Experience
  const rawExperience = parsed.experience?.highlights || [];
  const detectedRoles = parsed.experience?.detectedRoles || [];
  const estimatedYears = parsed.experience?.estimatedYears || 0;

  // Tailoring suggestions from Application Package
  const tailoringSuggestions =
    application?.application?.resumeSuggestions ||
    application?.resumeSuggestions ||
    [];

  // Summary
  const summary =
    application?.application?.fitSummary ||
    application?.fitSummary ||
    userProfile?.careerGoal ||
    `Experienced professional with competencies in ${skills.allSkills.slice(0, 5).join(", ")}.`;

  // Factual Education — never fabricate unverified degrees
  const education = parsed.education?.degrees?.length
    ? parsed.education.degrees.map((deg, i) => ({
        degree: deg,
        field: parsed.education.fieldOfStudy || "",
        institution: parsed.education.institutions?.[i] || "",
        year: parsed.education.graduationYears?.[i] || "",
      }))
    : [];

  return {
    name,
    contact,
    summary,
    tailoringSuggestions,
    skills,
    estimatedYears,
    detectedRoles,
    rawExperience,
    education,
    jobTitle: application?.job?.title || "Target Role",
    company: application?.job?.company || "Target Company",
  };
}

// -----------------------------------------------------------------------------
// 3. PDF GENERATOR (Standard PDF 1.4)
// -----------------------------------------------------------------------------
function escapePdfText(text) {
  if (!text) return "";
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[\r\n\t]+/g, " ");
}

function wrapText(text, maxChars = 75) {
  if (!text) return [];
  const words = String(text).split(" ");
  const lines = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += " " + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function generateResumePdf(data) {
  const lines = [];

  // Contact Info
  const contactParts = [
    data.contact.email,
    data.contact.phone,
    data.contact.location,
    data.contact.linkedin,
    data.contact.github,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    lines.push({ text: contactParts.join("  |  "), size: 9, isHeader: false, spaceAfter: 8 });
  }

  // Section: Target Position & Professional Summary
  lines.push({
    text: `PROFESSIONAL SUMMARY — TARGETING: ${data.jobTitle.toUpperCase()} AT ${data.company.toUpperCase()}`,
    size: 11,
    isHeader: true,
    spaceAfter: 4,
  });
  const summaryLines = wrapText(data.summary, 82);
  for (const sl of summaryLines) {
    lines.push({ text: sl, size: 9.5, isHeader: false, spaceAfter: 2 });
  }
  lines.push({ text: "", size: 0, isHeader: false, spaceAfter: 6 });

  // Section: Role-Tailored Alignment & Key Highlights
  if (data.tailoringSuggestions.length > 0) {
    lines.push({ text: "ROLE-TAILORED HIGHLIGHTS & KEY VALUE ALIGNMENT", size: 11, isHeader: true, spaceAfter: 4 });
    for (const sug of data.tailoringSuggestions) {
      const wrapped = wrapText(sug, 78);
      for (let i = 0; i < wrapped.length; i++) {
        lines.push({
          text: (i === 0 ? "*  " : "   ") + wrapped[i],
          size: 9.5,
          isHeader: false,
          spaceAfter: 2,
        });
      }
    }
    lines.push({ text: "", size: 0, isHeader: false, spaceAfter: 6 });
  }

  // Section: Core Technical Skills
  lines.push({ text: "CORE TECHNICAL SKILLS", size: 11, isHeader: true, spaceAfter: 4 });
  if (data.skills.languages.length > 0) {
    lines.push({ text: `Languages: ${data.skills.languages.join(", ")}`, size: 9.5, isHeader: false, spaceAfter: 2 });
  }
  if (data.skills.frameworks.length > 0) {
    lines.push({ text: `Frameworks & Libraries: ${data.skills.frameworks.join(", ")}`, size: 9.5, isHeader: false, spaceAfter: 2 });
  }
  if (data.skills.databases.length > 0) {
    lines.push({ text: `Databases & Storage: ${data.skills.databases.join(", ")}`, size: 9.5, isHeader: false, spaceAfter: 2 });
  }
  if (data.skills.cloudDevops.length > 0) {
    lines.push({ text: `Cloud & DevOps: ${data.skills.cloudDevops.join(", ")}`, size: 9.5, isHeader: false, spaceAfter: 2 });
  }
  if (
    !data.skills.languages.length &&
    !data.skills.frameworks.length &&
    data.skills.allSkills.length > 0
  ) {
    lines.push({ text: `Verified Competencies: ${data.skills.allSkills.join(", ")}`, size: 9.5, isHeader: false, spaceAfter: 2 });
  }
  lines.push({ text: "", size: 0, isHeader: false, spaceAfter: 6 });

  if (data.rawExperience.length > 0) {
    lines.push({ text: "PROFESSIONAL EXPERIENCE & ACHIEVEMENTS", size: 11, isHeader: true, spaceAfter: 4 });
    if (data.detectedRoles.length > 0) {
      lines.push({
        text: `Primary Profile Track: ${data.detectedRoles.join(", ")}${data.estimatedYears ? ` (${data.estimatedYears}+ Years Demonstrated Experience)` : ""}`,
        size: 9.5,
        isHeader: false,
        spaceAfter: 3,
      });
    }
    for (const exp of data.rawExperience.slice(0, 8)) {
      const wrapped = wrapText(exp, 78);
      for (let i = 0; i < wrapped.length; i++) {
        lines.push({
          text: (i === 0 ? "*  " : "   ") + wrapped[i],
          size: 9.5,
          isHeader: false,
          spaceAfter: 2,
        });
      }
    }
    lines.push({ text: "", size: 0, isHeader: false, spaceAfter: 6 });
  } else if (data.detectedRoles.length > 0) {
    lines.push({ text: "PROFESSIONAL PROFILE", size: 11, isHeader: true, spaceAfter: 4 });
    lines.push({
      text: `Profile Track: ${data.detectedRoles.join(", ")}${data.estimatedYears ? ` (${data.estimatedYears}+ Years Experience)` : ""}`,
      size: 9.5,
      isHeader: false,
      spaceAfter: 4,
    });
  }

  // Section: Education (only when grounded education records exist)
  if (data.education.length > 0) {
    lines.push({ text: "EDUCATION & CREDENTIALS", size: 11, isHeader: true, spaceAfter: 4 });
    for (const edu of data.education) {
      const eduStr = [edu.degree, edu.field ? `in ${edu.field}` : "", edu.institution ? `- ${edu.institution}` : "", edu.year].filter(Boolean).join(" ");
      lines.push({ text: `*  ${eduStr}`, size: 9.5, isHeader: false, spaceAfter: 2 });
    }
  }

  // Render text stream
  let streamContent = `BT\n/F1 16 Tf\n50 745 Td\n(${escapePdfText(data.name.toUpperCase())}) Tj\nET\n`;
  let currentY = 725;

  for (const item of lines) {
    if (!item.text) {
      currentY -= item.spaceAfter || 6;
      continue;
    }
    if (currentY < 40) break; // bounded page height
    const size = item.size || 9.5;
    streamContent += `BT\n/F1 ${size} Tf\n50 ${currentY} Td\n(${escapePdfText(item.text)}) Tj\nET\n`;
    currentY -= (size + (item.spaceAfter || 3));
  }

  const streamLen = Buffer.byteLength(streamContent, "latin1");
  let pdfStr = "%PDF-1.4\n";
  const offsets = [];

  offsets.push(pdfStr.length);
  pdfStr += "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";

  offsets.push(pdfStr.length);
  pdfStr += "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";

  offsets.push(pdfStr.length);
  pdfStr += "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n";

  offsets.push(pdfStr.length);
  pdfStr += "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n";

  offsets.push(pdfStr.length);
  pdfStr += `5 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}endstream\nendobj\n`;

  const xrefStart = pdfStr.length;
  pdfStr += "xref\n0 6\n0000000000 65535 f \n";
  for (const o of offsets) {
    pdfStr += String(o).padStart(10, "0") + " 00000 n \n";
  }
  pdfStr += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdfStr, "latin1");
}

// -----------------------------------------------------------------------------
// 4. DOCX GENERATOR (Standard OpenXML Word Document)
// -----------------------------------------------------------------------------
function escapeXml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function xmlParagraph(text, { bold = false, size = 20, heading = false, bullet = false } = {}) {
  const bTag = bold ? "<w:b/>" : "";
  const szTag = size ? `<w:sz w:val="${size}"/>` : "";
  const numPr = bullet
    ? '<w:pPr><w:pStyle w:val="ListParagraph"/><w:rPr>' + bTag + szTag + "</w:rPr></w:pPr>"
    : heading
    ? '<w:pPr><w:spacing w:before="180" w:after="60"/><w:rPr>' + bTag + szTag + "</w:rPr></w:pPr>"
    : '<w:pPr><w:spacing w:after="40"/><w:rPr>' + bTag + szTag + "</w:rPr></w:pPr>";

  const prefix = bullet ? "•  " : "";
  return `<w:p>${numPr}<w:r><w:rPr>${bTag}${szTag}</w:rPr><w:t xml:space="preserve">${escapeXml(prefix + text)}</w:t></w:r></w:p>`;
}

function generateResumeDocx(data) {
  let bodyXml = "";

  // Name (Title)
  bodyXml += xmlParagraph(data.name.toUpperCase(), { bold: true, size: 32 });

  // Contact Info
  const contactParts = [
    data.contact.email,
    data.contact.phone,
    data.contact.location,
    data.contact.linkedin,
    data.contact.github,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    bodyXml += xmlParagraph(contactParts.join("  |  "), { size: 18 });
  }

  // Summary
  bodyXml += xmlParagraph(`PROFESSIONAL SUMMARY — TARGETING: ${data.jobTitle.toUpperCase()} AT ${data.company.toUpperCase()}`, {
    bold: true,
    size: 22,
    heading: true,
  });
  bodyXml += xmlParagraph(data.summary, { size: 20 });

  // Tailoring Highlights
  if (data.tailoringSuggestions.length > 0) {
    bodyXml += xmlParagraph("ROLE-TAILORED HIGHLIGHTS & VALUE ALIGNMENT", {
      bold: true,
      size: 22,
      heading: true,
    });
    for (const sug of data.tailoringSuggestions) {
      bodyXml += xmlParagraph(sug, { size: 20, bullet: true });
    }
  }

  // Core Technical Skills
  bodyXml += xmlParagraph("CORE TECHNICAL SKILLS", {
    bold: true,
    size: 22,
    heading: true,
  });
  if (data.skills.languages.length > 0) {
    bodyXml += xmlParagraph(`Languages: ${data.skills.languages.join(", ")}`, { size: 20, bullet: true });
  }
  if (data.skills.frameworks.length > 0) {
    bodyXml += xmlParagraph(`Frameworks & Libraries: ${data.skills.frameworks.join(", ")}`, { size: 20, bullet: true });
  }
  if (data.skills.databases.length > 0) {
    bodyXml += xmlParagraph(`Databases & Storage: ${data.skills.databases.join(", ")}`, { size: 20, bullet: true });
  }
  if (data.skills.cloudDevops.length > 0) {
    bodyXml += xmlParagraph(`Cloud & DevOps: ${data.skills.cloudDevops.join(", ")}`, { size: 20, bullet: true });
  }
  if (
    !data.skills.languages.length &&
    !data.skills.frameworks.length &&
    data.skills.allSkills.length > 0
  ) {
    bodyXml += xmlParagraph(`Verified Competencies: ${data.skills.allSkills.join(", ")}`, { size: 20, bullet: true });
  }

  // Professional Experience (factual only)
  if (data.rawExperience.length > 0) {
    bodyXml += xmlParagraph("PROFESSIONAL EXPERIENCE & ACHIEVEMENTS", {
      bold: true,
      size: 22,
      heading: true,
    });
    if (data.detectedRoles.length > 0) {
      bodyXml += xmlParagraph(`Profile Track: ${data.detectedRoles.join(", ")}${data.estimatedYears ? ` (${data.estimatedYears}+ Years Demonstrated Experience)` : ""}`, { size: 20, bullet: true });
    }
    for (const exp of data.rawExperience.slice(0, 8)) {
      bodyXml += xmlParagraph(exp, { size: 20, bullet: true });
    }
  } else if (data.detectedRoles.length > 0) {
    bodyXml += xmlParagraph("PROFESSIONAL PROFILE", {
      bold: true,
      size: 22,
      heading: true,
    });
    bodyXml += xmlParagraph(`Profile Track: ${data.detectedRoles.join(", ")}${data.estimatedYears ? ` (${data.estimatedYears}+ Years Experience)` : ""}`, { size: 20, bullet: true });
  }

  // Education (factual only)
  if (data.education.length > 0) {
    bodyXml += xmlParagraph("EDUCATION & CREDENTIALS", {
      bold: true,
      size: 22,
      heading: true,
    });
    for (const edu of data.education) {
      const eduStr = [edu.degree, edu.field ? `in ${edu.field}` : "", edu.institution ? `— ${edu.institution}` : "", edu.year].filter(Boolean).join(" ");
      bodyXml += xmlParagraph(eduStr, { size: 20, bullet: true });
    }
  }

  const contentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '</Types>';

  const relsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>';

  const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body>${bodyXml}</w:body>` +
    '</w:document>';

  return createZipArchive([
    { path: "[Content_Types].xml", content: contentTypesXml },
    { path: "_rels/.rels", content: relsXml },
    { path: "word/document.xml", content: docXml },
  ]);
}

// -----------------------------------------------------------------------------
// 5. MAIN SERVICE EXPORT
// -----------------------------------------------------------------------------
class TailoredResumeExportService {
  /**
   * Generates a tailored resume binary document based on grounded resume/profile data
   * and application package suggestions.
   *
   * @param {Object} params
   * @param {Object} params.resume - Active Resume document
   * @param {Object} params.userProfile - Candidate profile
   * @param {Object} params.application - JobApplication document
   * @param {string} params.format - "pdf" | "docx"
   * @returns {{ buffer: Buffer, mimeType: string, fileName: string }}
   */
  generateDocument({ resume, userProfile, application, format = "pdf" } = {}) {
    if (!resume && !userProfile) {
      throw new Error("Cannot generate resume: Resume or Profile context is required.");
    }

    const structuredData = extractStructuredResume({
      resume,
      userProfile,
      application,
    });

    const sanitizedCandidateName = (structuredData.name || "Candidate")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_");

    const requestedFormat = String(format || "pdf").toLowerCase().trim();

    if (requestedFormat === "docx") {
      const buffer = generateResumeDocx(structuredData);
      return {
        buffer,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileName: `${sanitizedCandidateName}_Tailored_Resume.docx`,
      };
    }

    // Default to PDF
    const buffer = generateResumePdf(structuredData);
    return {
      buffer,
      mimeType: "application/pdf",
      fileName: `${sanitizedCandidateName}_Tailored_Resume.pdf`,
    };
  }
}

module.exports = {
  TailoredResumeExportService,
  tailoredResumeExportService: new TailoredResumeExportService(),
  extractStructuredResume,
  generateResumePdf,
  generateResumeDocx,
};
