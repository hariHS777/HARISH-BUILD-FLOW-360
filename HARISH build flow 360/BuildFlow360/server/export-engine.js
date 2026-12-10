/**
 * BUILDFLOW 360 — Genuine Binary XLSX (OpenXML) & PDF Export Engine
 * Zero external dependencies. Produces compliant multi-sheet .xlsx workbooks
 * and valid multi-page .pdf statements & payment receipts.
 */
const zlib = require('zlib');

// Standard CRC-32 table for ZIP archive entries
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function xmlEscape(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colLetter(idx) {
  let s = '';
  let n = idx + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(rows) {
  const body = rows
    .map((row, rIdx) => {
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          const styleIdx = rIdx === 0 ? 1 : rIdx === 1 ? 2 : 0;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" s="${styleIdx}"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${xmlEscape(val)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"/></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="18" defaultColWidth="22"/>` +
    `<sheetData>${body}</sheetData></worksheet>`;
}

/**
 * Package named worksheets [{ name, rows: [][] }] into a valid .xlsx Buffer
 */
function buildXlsxBuffer(sheets) {
  const safeSheets = sheets.map((s) => ({
    name: String(s.name).slice(0, 31).replace(/[\\/*?:[\]]/g, '-'),
    rows: s.rows || []
  }));

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    safeSheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('') +
    `</Types>`;

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    safeSheets
      .map((s, i) => `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('') +
    `</sheets></workbook>`;

  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    safeSheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('') +
    `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF07182F"/><name val="Calibri"/></font></fonts>` +
    `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF07182F"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>` +
    `</styleSheet>`;

  const entries = [
    { path: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { path: '_rels/.rels', data: Buffer.from(rootRels, 'utf8') },
    { path: 'xl/workbook.xml', data: Buffer.from(workbookXml, 'utf8') },
    { path: 'xl/_rels/workbook.xml.rels', data: Buffer.from(workbookRels, 'utf8') },
    { path: 'xl/styles.xml', data: Buffer.from(stylesXml, 'utf8') },
    ...safeSheets.map((s, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      data: Buffer.from(buildWorksheetXml(s.rows), 'utf8')
    }))
  ];

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.path, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(uncompressed.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function fmtInr(num) {
  return `INR ${Number(num || 0).toLocaleString('en-IN')}`;
}

function buildProjectWorkbookXlsx(statementData, { isClientSafe = true } = {}) {
  const c = statementData.contract;
  const p = statementData.payments;
  const e = statementData.emi;
  const genDate = statementData.statementGeneratedAt || new Date().toISOString().slice(0, 16).replace('T', ' ');

  const sheet1 = {
    name: 'Financial Summary',
    rows: [
      ['BUILDFLOW 360 - CLIENT PAYMENT STATEMENT', '', '', ''],
      ['Metric / Field', 'Value', 'Amount (Numeric)', 'Notes'],
      ['Client Name', statementData.clientName, '', `Client ID: ${statementData.clientId}`],
      ['Project Name', statementData.projectName, '', `Project ID: ${statementData.registrationId}`],
      ['Project Manager', statementData.projectManager, '', `Status: ${statementData.projectStatus}`],
      ['Statement Generation Date', genDate, '', isClientSafe ? 'Client-Safe Authorized Statement' : 'Business Statement'],
      ['Original Contract Amount', fmtInr(c.originalContractAmount), c.originalContractAmount, ''],
      ['Current Approved Contract Amount', fmtInr(c.currentApprovedContractAmount), c.currentApprovedContractAmount, c.revisionNotes || ''],
      ['Total Verified Amount Paid', fmtInr(p.totalNetPayments), p.totalNetPayments, 'Verified receipts minus approved refunds'],
      ['Total Remaining Balance', fmtInr(p.outstandingAmount), p.outstandingAmount, 'Outstanding payable balance'],
      ['Payment Progress', `${p.paymentProgressPct}%`, p.paymentProgressPct, ''],
      ['Payment Under Verification', fmtInr(p.underVerificationAmount), p.underVerificationAmount, 'Not counted in Total Paid until verified'],
      ['Overdue Amount', fmtInr(p.overdueAmount), p.overdueAmount, 'Unpaid EMIs past due date'],
      ['EMI Plan Name', e.planName, '', `Status: ${e.emiStatus}`],
      ['Total EMI Installments', e.totalInstallments, e.totalInstallments, ''],
      ['EMIs Paid', e.emiPaidCount, e.emiPaidCount, ''],
      ['EMIs Remaining', e.emiRemainingCount, e.emiRemainingCount, ''],
      ['Monthly EMI Amount', fmtInr(e.monthlyEmiAmount), e.monthlyEmiAmount, ''],
      ['Next EMI Due Date', e.nextDueDate || 'Settled / None', e.nextEmiAmount || 0, e.nextEmiNumber ? `EMI #${e.nextEmiNumber}` : '']
    ]
  };

  const sheet2 = {
    name: 'EMI Schedule',
    rows: [
      ['BUILDFLOW 360 - EMI PAYMENT SCHEDULE', '', '', '', '', '', '', ''],
      ['EMI Number', 'Due Date', 'Installment Amount', 'Paid Amount', 'Remaining Amount', 'Payment Date', 'Payment Status', 'Payment Reference / Receipt'],
      ...e.installments.map((inst) => [
        `EMI ${inst.emiNumber}`,
        inst.dueDate,
        inst.installmentAmount,
        inst.paidAmount,
        inst.remainingAmount,
        inst.paymentDate || '-',
        inst.paymentStatus,
        [inst.paymentReference, inst.receiptId].filter(Boolean).join(' / ') || '-'
      ])
    ]
  };

  const sheet3 = {
    name: 'Payment History',
    rows: [
      ['BUILDFLOW 360 - PAYMENT TRANSACTION HISTORY', '', '', '', '', '', '', ''],
      ['Transaction ID', 'Payment Date', 'Amount', 'Payment Method', 'Reference Number', 'Type', 'EMI #', 'Verification Status'],
      ...statementData.transactions.map((t) => [
        t.id,
        t.paymentDate,
        t.amount,
        t.paymentMethod,
        t.transactionReference,
        t.paymentType,
        t.emiNumber ? `EMI ${t.emiNumber}` : 'Non-EMI / Consolidated',
        t.verificationStatus
      ])
    ]
  };

  const sheet4 = {
    name: 'Project Financial Details',
    rows: [
      ['BUILDFLOW 360 - PROJECT CONTRACT & ADJUSTMENT DETAILS', '', ''],
      ['Financial Line Item', 'Amount', 'Remarks'],
      ['Original Contract Amount', c.originalContractAmount, 'Base executed contract'],
      ['Approved Additional Work', c.approvedAdditionalWork, c.revisionNotes || 'Authorized scope additions'],
      ['Approved Discounts', -c.approvedDiscounts, 'Authorized rebates/discounts'],
      ['Approved Adjustments', c.approvedAdjustments, 'Audited contract adjustments'],
      ['Applicable Taxes', c.applicableTaxes, 'Tax line if separately billed'],
      ['Current Approved Contract Amount', c.currentApprovedContractAmount, 'Reconciled approved contract total'],
      ['Verified Gross Payments', p.verifiedPaymentsReceived, 'Sum of Verified client transactions'],
      ['Verified Refunds', -p.verifiedRefunds, 'Approved refunds issued'],
      ['Total Net Payments', p.totalNetPayments, 'Verified Payments - Verified Refunds'],
      ['Other Authorized Credits', -c.otherAuthorizedCredits, 'Authorized credit notes'],
      ['Final Outstanding Balance', p.outstandingAmount, 'Current Approved Contract - Net Payments - Credits'],
      ['Reconciliation Status', statementData.reconciliationWarning || 'Reconciled (Contract matches Advance + EMI Schedule)', '']
    ]
  };

  return buildXlsxBuffer([sheet1, sheet2, sheet3, sheet4]);
}

function buildCeoOverviewWorkbookXlsx(ceoData) {
  const s = ceoData.summary;
  const sheet1 = {
    name: 'CEO Financial Overview',
    rows: [
      ['BUILDFLOW 360 - CEO CONSOLIDATED RECEIVABLES & EMI REPORT', '', ''],
      ['Company', ceoData.companyName, 'Verified Records Only'],
      ['Generated At', ceoData.generatedAt, ''],
      ['Total Project Contract Value', s.totalContractValue, fmtInr(s.totalContractValue)],
      ['Total Verified Client Collections', s.totalVerifiedCollections, fmtInr(s.totalVerifiedCollections)],
      ['Total Outstanding Receivables', s.totalOutstandingReceivables, fmtInr(s.totalOutstandingReceivables)],
      ['Total Overdue Receivables', s.totalOverdueReceivables, fmtInr(s.totalOverdueReceivables)],
      ['Total Active EMI Agreements', s.totalActiveEmiPlans, ''],
      ['Total EMI Installments Received', s.totalEmiInstallmentsReceived, ''],
      ['Total EMI Installments Pending', s.totalEmiInstallmentsPending, '']
    ]
  };

  const sheet2 = {
    name: 'Project-Wise Reports',
    rows: [
      ['PROJECT-WISE VERIFIED PAYMENT & EMI SUMMARY', '', '', '', '', '', '', ''],
      ['Project ID', 'Project Name', 'Client', 'Status', 'Approved Contract', 'Total Paid', 'Outstanding', 'Overdue', 'EMI Progress'],
      ...ceoData.projectReports.map((r) => [
        r.registrationId,
        r.projectName,
        r.clientName,
        r.projectStatus,
        r.contractAmount,
        r.totalPaid,
        r.outstandingAmount,
        r.overdueAmount,
        `${r.installmentsPaid}/${r.totalInstallments}`
      ])
    ]
  };

  const sheet3 = {
    name: 'Client-Wise Reports',
    rows: [
      ['CLIENT-WISE PAYMENT PORTFOLIO', '', '', '', '', ''],
      ['Client ID', 'Client Name', 'Project', 'Contract Amount', 'Verified Paid', 'Outstanding'],
      ...ceoData.clientReports.map((c) => [c.clientId, c.clientName, c.projectName, c.contractAmount, c.totalPaid, c.outstandingAmount])
    ]
  };

  const sheet4 = {
    name: 'Monthly Collection Trends',
    rows: [
      ['MONTHLY VERIFIED COLLECTION TRENDS', '', ''],
      ['Month', 'Verified Collection Amount', 'Transactions Count'],
      ...ceoData.monthlyTrends.map((m) => [m.month, m.amount, m.count])
    ]
  };

  return buildXlsxBuffer([sheet1, sheet2, sheet3, sheet4]);
}

// =========================================================================
// Minimal Multi-Page Valid Binary PDF 1.4 Writer
// =========================================================================
function pdfEscape(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfFromLines(title, subtitle, lines) {
  const pageWidth = 595;
  const pageHeight = 842;
  const linesPerPage = 44;
  const chunks = [];
  for (let i = 0; i < Math.max(1, lines.length); i += linesPerPage) {
    chunks.push(lines.slice(i, i + linesPerPage));
  }

  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const fontMonoId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const pageIds = [];
  const pagesPlaceholderIdx = addObj(''); // filled after pages created

  chunks.forEach((pageLines, pageIdx) => {
    const cmds = [];
    // Navy header banner
    cmds.push('0.027 0.094 0.184 rg');
    cmds.push(`0 ${pageHeight - 72} ${pageWidth} 72 re f`);
    // Gold accent stripe
    cmds.push('0.839 0.675 0.404 rg');
    cmds.push(`0 ${pageHeight - 75} ${pageWidth} 3 re f`);
    // Header text
    cmds.push('BT 1 1 1 rg');
    cmds.push(`/F2 15 Tf 40 ${pageHeight - 34} Td (${pdfEscape(title)}) Tj`);
    cmds.push(`/F1 9 Tf 0 -18 Td (${pdfEscape(subtitle)}   |   Page ${pageIdx + 1} of ${chunks.length}) Tj ET`);

    // Body lines
    let y = pageHeight - 102;
    for (const ln of pageLines) {
      const style = typeof ln === 'string' ? { text: ln, bold: false, mono: false, color: '0.09 0.14 0.22' } : ln;
      const font = style.bold ? '/F2' : style.mono ? '/F3' : '/F1';
      const sz = style.size || (style.bold ? 10.5 : 9.2);
      cmds.push(`BT ${style.color || '0.09 0.14 0.22'} rg ${font} ${sz} Tf 40 ${y} Td (${pdfEscape(style.text)}) Tj ET`);
      y -= style.gap || 15;
    }

    // Footer
    cmds.push('BT 0.40 0.45 0.52 rg /F1 8 Tf 40 24 Td (Generated strictly from verified BuildFlow 360 database records. Confidential financial document.) Tj ET');

    const streamStr = cmds.join('\n');
    const contentId = addObj(`<< /Length ${Buffer.byteLength(streamStr, 'utf8')} >>\nstream\n${streamStr}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderIdx} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R /F3 ${fontMonoId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[pagesPlaceholderIdx - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderIdx} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, idx) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function buildProjectStatementPdfBuffer(statementData, { isClientSafe = true } = {}) {
  const c = statementData.contract;
  const p = statementData.payments;
  const e = statementData.emi;
  const lines = [
    { text: `Client: ${statementData.clientName} (${statementData.clientId})   |   Project: ${statementData.projectName} (${statementData.registrationId})`, bold: true, size: 10 },
    { text: `Project Manager: ${statementData.projectManager}   |   Project Status: ${statementData.projectStatus}`, size: 9.2 },
    { text: `Statement Date: ${statementData.statementGeneratedAt || new Date().toISOString().slice(0, 16)}   |   Verification Status: Verified Database Ledger`, size: 9.2, gap: 20 },

    { text: '1. CONTRACT & PAYMENT SUMMARY', bold: true, color: '0.145 0.388 0.922', size: 11 },
    { text: `Original Contract Amount      : ${fmtInr(c.originalContractAmount)}`, mono: true },
    { text: `Approved Additions / Discounts: +${fmtInr(c.approvedAdditionalWork)} / -${fmtInr(c.approvedDiscounts)}`, mono: true },
    { text: `Current Approved Contract     : ${fmtInr(c.currentApprovedContractAmount)}`, mono: true, bold: true },
    { text: `Total Verified Amount Paid    : ${fmtInr(p.totalNetPayments)} (${p.paymentProgressPct}%)`, mono: true, color: '0.06 0.55 0.35' },
    { text: `Total Remaining Balance       : ${fmtInr(p.outstandingAmount)}`, mono: true, color: '0.145 0.388 0.922' },
    { text: `Overdue Amount                : ${fmtInr(p.overdueAmount)}   |   Under Verification: ${fmtInr(p.underVerificationAmount)}`, mono: true, gap: 20 },

    { text: '2. EMI PROGRESS OVERVIEW', bold: true, color: '0.145 0.388 0.922', size: 11 },
    { text: `EMI Plan: ${e.planName}   |   Status: ${e.emiStatus}`, size: 9.2 },
    { text: `Installments Paid: ${e.emiPaidCount} of ${e.totalInstallments} (${e.emiCompletionPct}%)   |   Remaining: ${e.emiRemainingCount} installment(s)`, size: 9.2 },
    { text: `Monthly EMI Amount: ${fmtInr(e.monthlyEmiAmount)}   |   Next Due Date: ${e.nextDueDate || 'Completed / N/A'}`, size: 9.2, gap: 20 },

    { text: '3. EMI PAYMENT SCHEDULE', bold: true, color: '0.145 0.388 0.922', size: 11 },
    { text: 'EMI #    Due Date     Amount          Paid            Remaining       Status', bold: true, mono: true, size: 8.5 }
  ];

  e.installments.forEach((i) => {
    lines.push({
      text: `EMI ${String(i.emiNumber).padEnd(4)} ${i.dueDate}   ${fmtInr(i.installmentAmount).padEnd(15)} ${fmtInr(i.paidAmount).padEnd(15)} ${fmtInr(i.remainingAmount).padEnd(15)} ${i.paymentStatus}`,
      mono: true,
      size: 8.3
    });
  });

  lines.push({ text: '', gap: 10 });
  lines.push({ text: '4. PAYMENT TRANSACTION HISTORY', bold: true, color: '0.145 0.388 0.922', size: 11 });
  lines.push({ text: 'Txn ID         Date         Amount          Method          Reference        Status', bold: true, mono: true, size: 8.5 });
  statementData.transactions.forEach((t) => {
    lines.push({
      text: `${t.id.padEnd(14)} ${t.paymentDate}   ${fmtInr(t.amount).padEnd(15)} ${t.paymentMethod.padEnd(15)} ${t.transactionReference.padEnd(16)} ${t.verificationStatus}`,
      mono: true,
      size: 8.3
    });
  });

  return buildPdfFromLines(
    'BUILDFLOW 360 - CLIENT PAYMENT STATEMENT',
    isClientSafe ? 'Authorized Client Statement (No Internal Company Figures)' : 'Authorized Management Statement',
    lines
  );
}

function buildReceiptPdfBuffer(state, txn) {
  const lines = [
    { text: `OFFICIAL VERIFIED PAYMENT RECEIPT: ${txn.receiptId || txn.id}`, bold: true, size: 12, gap: 20 },
    { text: `Client Name       : ${state.clientName} (${state.clientId})`, mono: true },
    { text: `Project           : ${state.projectName} (${state.registrationId})`, mono: true },
    { text: `Transaction ID    : ${txn.id}`, mono: true },
    { text: `Payment Date      : ${txn.paymentDate}`, mono: true },
    { text: `Amount Verified   : ${fmtInr(txn.amount)}`, mono: true, bold: true },
    { text: `Payment Method    : ${txn.paymentMethod}`, mono: true },
    { text: `Reference Number  : ${txn.transactionReference}`, mono: true },
    { text: `EMI Allocation    : ${txn.emiNumber ? `EMI ${txn.emiNumber}` : txn.paymentType}`, mono: true },
    { text: `Verified By       : ${txn.verifiedBy || 'Authorized Finance Admin'}`, mono: true },
    { text: `Remaining Balance : ${fmtInr(state.payments.outstandingAmount)}`, mono: true, gap: 22 },
    { text: 'This receipt confirms verified receipt of funds in BuildFlow 360 financial records.', size: 9.5 }
  ];
  return buildPdfFromLines('BUILDFLOW 360 - PAYMENT RECEIPT', `Receipt Ref: ${txn.receiptId || txn.id}`, lines);
}

function buildCeoOverviewPdfBuffer(ceoData) {
  const s = ceoData.summary;
  const lines = [
    { text: `Organization: ${ceoData.companyName}   |   Generated: ${ceoData.generatedAt}`, bold: true, gap: 18 },
    { text: 'CONSOLIDATED EXECUTIVE RECEIVABLES & EMI SUMMARY', bold: true, color: '0.145 0.388 0.922', size: 11 },
    { text: `Total Project Contract Value      : ${fmtInr(s.totalContractValue)}`, mono: true },
    { text: `Total Verified Client Collections : ${fmtInr(s.totalVerifiedCollections)}`, mono: true, color: '0.06 0.55 0.35' },
    { text: `Total Outstanding Receivables     : ${fmtInr(s.totalOutstandingReceivables)}`, mono: true, color: '0.145 0.388 0.922' },
    { text: `Total Overdue Receivables         : ${fmtInr(s.totalOverdueReceivables)}`, mono: true, color: '0.80 0.15 0.15' },
    { text: `Active EMI Plans: ${s.totalActiveEmiPlans}   |   EMIs Paid: ${s.totalEmiInstallmentsReceived}   |   EMIs Pending: ${s.totalEmiInstallmentsPending}`, size: 9.2, gap: 20 },
    { text: 'PROJECT-WISE BREAKDOWN', bold: true, color: '0.145 0.388 0.922', size: 11 },
    { text: 'Project                  Client              Contract         Paid             Outstanding      EMI', bold: true, mono: true, size: 8.3 },
    ...ceoData.projectReports.map((r) => ({
      text: `${r.projectName.slice(0, 22).padEnd(24)} ${r.clientName.slice(0, 18).padEnd(19)} ${fmtInr(r.contractAmount).padEnd(16)} ${fmtInr(r.totalPaid).padEnd(16)} ${fmtInr(r.outstandingAmount).padEnd(16)} ${r.installmentsPaid}/${r.totalInstallments}`,
      mono: true,
      size: 8.1
    }))
  ];
  return buildPdfFromLines('BUILDFLOW 360 - CEO FINANCIAL OVERVIEW', ceoData.companyName, lines);
}

module.exports = {
  buildProjectWorkbookXlsx,
  buildCeoOverviewWorkbookXlsx,
  buildProjectStatementPdfBuffer,
  buildReceiptPdfBuffer,
  buildCeoOverviewPdfBuffer
};
