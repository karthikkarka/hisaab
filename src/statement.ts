import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  HeadingLevel,
} from 'docx';

export interface StatementTransaction {
  id?: number | string;
  date: string;
  customerName: string;
  phone: string;
  type: 'credit' | 'payment';
  amount: number;
  note?: string;
}

export interface StatementOptions {
  shopName: string;
  period: 'today' | 'week' | 'month' | 'custom' | 'customer';
  periodLabel: string;
  statementType: 'all' | 'credit' | 'payment';
  generatedDateStr: string;
  creditGiven: number;
  collected: number;
  transactions: StatementTransaction[];
  customerInfo?: {
    name: string;
    phone: string;
    balance?: number;
  };
}

/**
 * Format numbers with Indian comma grouping (e.g. 14,13,356 or 11,820)
 */
export function formatAmount(num: number): string {
  const parts = Math.round(Number(num) || 0).toString().split('.');
  let lastThree = parts[0].substring(parts[0].length - 3);
  const otherNumbers = parts[0].substring(0, parts[0].length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  return otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
}

export function getStatementTitle(statementType: 'all' | 'credit' | 'payment', customerName?: string): string {
  if (customerName) {
    if (statementType === 'credit') return `Customer Statement of Credits - ${customerName}`;
    if (statementType === 'payment') return `Customer Statement of Payments - ${customerName}`;
    return `Customer Account Statement - ${customerName}`;
  }
  if (statementType === 'credit') return 'Statement of Credits (Credit Given)';
  if (statementType === 'payment') return 'Statement of Collected Payments';
  return 'Digital Khata Ledger - Period Statement';
}

/**
 * 1. Plain Text Statement (.txt)
 */
export function generateStatementTXT(options: StatementOptions): string {
  const title = getStatementTitle(options.statementType, options.customerInfo?.name);
  const divider = '='.repeat(80);
  const subDivider = '-'.repeat(80);

  const lines: string[] = [
    divider,
    `${options.shopName.toUpperCase()}`,
    title.toUpperCase(),
    divider,
  ];

  if (options.customerInfo) {
    lines.push(`Customer Name  : ${options.customerInfo.name}`);
    lines.push(`Mobile Number  : ${options.customerInfo.phone}`);
    if (options.customerInfo.balance !== undefined) {
      lines.push(`Current Balance: Rs. ${formatAmount(options.customerInfo.balance)}`);
    }
    lines.push(`Generated On   : ${options.generatedDateStr}`);
  } else {
    lines.push(`Period         : ${options.periodLabel}`);
    lines.push(`Generated On   : ${options.generatedDateStr}`);
  }
  lines.push(`Total Records  : ${options.transactions.length}`);
  lines.push(subDivider);
  lines.push('FINANCIAL SUMMARY:');

  if (options.statementType === 'all') {
    lines.push(`  Total Credit Given      : Rs. ${formatAmount(options.creditGiven)}`);
    lines.push(`  Total Payments Received : Rs. ${formatAmount(options.collected)}`);
    const net = options.creditGiven - options.collected;
    lines.push(`  Net Difference (Flow)   : Rs. ${formatAmount(net)} (${net >= 0 ? 'Net Receivable' : 'Net Received'})`);
  } else if (options.statementType === 'credit') {
    lines.push(`  Total Credit Given      : Rs. ${formatAmount(options.creditGiven)}`);
    lines.push(`  Credit Entries Count    : ${options.transactions.length}`);
  } else {
    lines.push(`  Total Payments Received : Rs. ${formatAmount(options.collected)}`);
    lines.push(`  Payment Entries Count   : ${options.transactions.length}`);
  }

  lines.push(subDivider);
  lines.push('TRANSACTION DETAILS:');
  lines.push(subDivider);

  // Table header
  const hIdx = '#'.padEnd(4);
  const hDate = 'Date'.padEnd(14);
  const hName = 'Customer Name'.padEnd(20);
  const hPhone = 'Mobile'.padEnd(13);
  const hType = 'Type'.padEnd(10);
  const hAmt = 'Amount'.padStart(12);
  const hNote = 'Note';
  lines.push(`${hIdx} ${hDate} ${hName} ${hPhone} ${hType} ${hAmt}  ${hNote}`);
  lines.push(subDivider);

  if (options.transactions.length === 0) {
    lines.push('  No transactions recorded for this selection.');
  } else {
    options.transactions.forEach((tx, i) => {
      const idx = String(i + 1).padEnd(4);
      const date = tx.date.padEnd(14);
      const name = (tx.customerName.length > 18 ? tx.customerName.slice(0, 17) + '…' : tx.customerName).padEnd(20);
      const phone = tx.phone.padEnd(13);
      const type = (tx.type === 'credit' ? 'Credit' : 'Payment').padEnd(10);
      const amt = `Rs. ${formatAmount(tx.amount)}`.padStart(12);
      const note = tx.note || '-';
      lines.push(`${idx} ${date} ${name} ${phone} ${type} ${amt}  ${note}`);
    });
  }

  lines.push(divider);
  lines.push(`END OF STATEMENT - ${options.shopName}`);
  lines.push(divider);

  return lines.join('\n');
}

/**
 * 2. CSV Statement (.csv)
 */
export function generateStatementCSV(options: StatementOptions): string {
  const rows: string[] = [];
  // UTF-8 BOM for Excel compatibility
  const bom = '\uFEFF';

  rows.push(`"Shop Name","${options.shopName.replace(/"/g, '""')}"`);
  rows.push(`"Statement Type","${getStatementTitle(options.statementType, options.customerInfo?.name).replace(/"/g, '""')}"`);
  if (options.customerInfo) {
    rows.push(`"Customer Name","${options.customerInfo.name.replace(/"/g, '""')}"`);
    rows.push(`"Customer Mobile","${options.customerInfo.phone.replace(/"/g, '""')}"`);
    if (options.customerInfo.balance !== undefined) {
      rows.push(`"Current Balance (Rs)","${options.customerInfo.balance}"`);
    }
  }
  rows.push(`"Period","${options.periodLabel.replace(/"/g, '""')}"`);
  rows.push(`"Generated On","${options.generatedDateStr.replace(/"/g, '""')}"`);
  rows.push('');

  // Summary
  if (options.statementType === 'all') {
    rows.push(`"Total Credit Given (Rs)","${options.creditGiven}"`);
    rows.push(`"Total Payments Collected (Rs)","${options.collected}"`);
    rows.push(`"Net Difference (Rs)","${options.creditGiven - options.collected}"`);
  } else if (options.statementType === 'credit') {
    rows.push(`"Total Credit Given (Rs)","${options.creditGiven}"`);
    rows.push(`"Credit Entries Count","${options.transactions.length}"`);
  } else {
    rows.push(`"Total Payments Collected (Rs)","${options.collected}"`);
    rows.push(`"Payment Entries Count","${options.transactions.length}"`);
  }
  rows.push(`"Total Transactions","${options.transactions.length}"`);
  rows.push('');

  // Table
  rows.push('"#","Date","Customer Name","Mobile Number","Transaction Type","Amount (Rs)","Note"');

  options.transactions.forEach((tx, idx) => {
    const row = [
      `"${idx + 1}"`,
      `"${tx.date.replace(/"/g, '""')}"`,
      `"${tx.customerName.replace(/"/g, '""')}"`,
      `"${tx.phone.replace(/"/g, '""')}"`,
      `"${tx.type === 'credit' ? 'Credit Given' : 'Payment Received'}"`,
      `"${tx.amount}"`,
      `"${(tx.note || '').replace(/"/g, '""')}"`,
    ];
    rows.push(row.join(','));
  });

  return bom + rows.join('\r\n');
}

/**
 * 3. Genuine Excel Spreadsheet (.xlsx)
 * Generated via SheetJS (xlsx) for zero-warning native Excel compatibility.
 */
export function generateStatementExcel(options: StatementOptions): Blob {
  const wb = XLSX.utils.book_new();
  const title = getStatementTitle(options.statementType, options.customerInfo?.name);

  const data: any[][] = [];
  data.push([options.shopName]);
  data.push([title]);
  if (options.customerInfo) {
    data.push([`Customer: ${options.customerInfo.name} (${options.customerInfo.phone})`]);
    if (options.customerInfo.balance !== undefined) {
      data.push([`Current Balance: Rs. ${formatAmount(options.customerInfo.balance)}`]);
    }
    data.push([`Generated: ${options.generatedDateStr}`]);
  } else {
    data.push([`Period: ${options.periodLabel}`, '', `Generated: ${options.generatedDateStr}`]);
  }
  data.push([]); // blank row

  // Financial summary (conditional based on statementType)
  if (options.statementType === 'all') {
    data.push(['Total Credit Given:', options.creditGiven]);
    data.push(['Total Collected:', options.collected]);
    data.push(['Net Difference:', options.creditGiven - options.collected]);
  } else if (options.statementType === 'credit') {
    data.push(['Total Credit Given:', options.creditGiven]);
    data.push(['Total Credit Entries:', options.transactions.length]);
  } else {
    data.push(['Total Collected:', options.collected]);
    data.push(['Total Payment Entries:', options.transactions.length]);
  }
  data.push([]); // blank row

  // Table header
  if (options.statementType === 'all') {
    data.push(['#', 'Date', 'Customer Name', 'Mobile Number', 'Type', 'Amount (Rs)', 'Note']);
    options.transactions.forEach((tx, idx) => {
      data.push([
        idx + 1,
        tx.date,
        tx.customerName,
        tx.phone,
        tx.type === 'credit' ? 'Credit' : 'Payment',
        tx.amount,
        tx.note || '',
      ]);
    });
    const totalAmount = options.transactions.reduce((acc, t) => acc + (t.amount || 0), 0);
    data.push(['', '', '', '', 'Total (Rs):', totalAmount, '']);
  } else {
    const amtHeader = options.statementType === 'credit' ? 'Credit Amount (Rs)' : 'Collected Amount (Rs)';
    data.push(['#', 'Date', 'Customer Name', 'Mobile Number', amtHeader, 'Note']);
    options.transactions.forEach((tx, idx) => {
      data.push([
        idx + 1,
        tx.date,
        tx.customerName,
        tx.phone,
        tx.amount,
        tx.note || '',
      ]);
    });
    const totalAmount = options.transactions.reduce((acc, t) => acc + (t.amount || 0), 0);
    data.push(['', '', '', 'Total (Rs):', totalAmount, '']);
  }

  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 26 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
    { wch: 30 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Statement');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * 4. Genuine Word Document (.docx)
 * Generated via docx library for native Microsoft Word compatibility without recovery warnings.
 */
export async function generateStatementDOCX(options: StatementOptions): Promise<Blob> {
  const title = getStatementTitle(options.statementType, options.customerInfo?.name);
  const children: any[] = [];

  // Header Title
  children.push(
    new Paragraph({
      text: options.shopName,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
    }),
    new Paragraph({
      text: title,
      heading: HeadingLevel.HEADING_2,
      spacing: { after: 120 },
    })
  );

  // Meta Paragraph
  const metaRuns: TextRun[] = [];
  if (options.customerInfo) {
    metaRuns.push(
      new TextRun({ text: 'Customer: ', bold: true }),
      new TextRun({ text: `${options.customerInfo.name} (${options.customerInfo.phone})   |   ` })
    );
  }
  metaRuns.push(
    new TextRun({ text: 'Period: ', bold: true }),
    new TextRun({ text: `${options.periodLabel}   |   ` }),
    new TextRun({ text: 'Generated: ', bold: true }),
    new TextRun({ text: `${options.generatedDateStr}   |   ` }),
    new TextRun({ text: 'Total Transactions: ', bold: true }),
    new TextRun({ text: `${options.transactions.length}` })
  );

  children.push(
    new Paragraph({
      children: metaRuns,
      spacing: { after: 240 },
    })
  );

  // Summary Stat Cards (Strictly conditional based on statementType)
  const summaryCells: TableCell[] = [];
  if (options.statementType !== 'payment') {
    summaryCells.push(
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: 'TOTAL CREDIT GIVEN', bold: true, size: 18, color: 'B91C1C' }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Rs. ${formatAmount(options.creditGiven)}`, bold: true, size: 24, color: 'B91C1C' }),
            ],
          }),
        ],
        shading: { fill: 'FEF2F2' },
      })
    );
  }

  if (options.statementType !== 'credit') {
    summaryCells.push(
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: 'TOTAL COLLECTED', bold: true, size: 18, color: '047857' }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Rs. ${formatAmount(options.collected)}`, bold: true, size: 24, color: '047857' }),
            ],
          }),
        ],
        shading: { fill: 'ECFDF5' },
      })
    );
  }

  if (options.statementType === 'all') {
    summaryCells.push(
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: 'NET DIFFERENCE', bold: true, size: 18, color: '1E293B' }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Rs. ${formatAmount(options.creditGiven - options.collected)}`,
                bold: true,
                size: 24,
                color: '1E293B',
              }),
            ],
          }),
        ],
        shading: { fill: 'F8FAFC' },
      })
    );
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: summaryCells })],
    }),
    new Paragraph({ text: '', spacing: { after: 200 } })
  );

  // Table Data
  const isAll = options.statementType === 'all';
  const headerCols = isAll
    ? ['#', 'Date', 'Customer Name', 'Mobile', 'Type', 'Amount (Rs)', 'Note']
    : ['#', 'Date', 'Customer Name', 'Mobile', options.statementType === 'credit' ? 'Credit Amount' : 'Collected Amount', 'Note'];

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: headerCols.map(
        (col) =>
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: col, bold: true, color: 'FFFFFF' })] })],
            shading: { fill: '92400E' },
          })
      ),
    }),
  ];

  if (options.transactions.length === 0) {
    rows.push(
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ text: 'No transactions recorded for this selection.' })],
            columnSpan: headerCols.length,
          }),
        ],
      })
    );
  } else {
    options.transactions.forEach((tx, idx) => {
      const vals = isAll
        ? [
            String(idx + 1),
            tx.date,
            tx.customerName,
            tx.phone,
            tx.type === 'credit' ? 'Credit' : 'Payment',
            `Rs. ${formatAmount(tx.amount)}`,
            tx.note || '-',
          ]
        : [
            String(idx + 1),
            tx.date,
            tx.customerName,
            tx.phone,
            `Rs. ${formatAmount(tx.amount)}`,
            tx.note || '-',
          ];

      rows.push(
        new TableRow({
          children: vals.map(
            (val, colIdx) =>
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: val,
                        bold: isAll ? colIdx === 2 || colIdx === 5 : colIdx === 2 || colIdx === 4,
                        color:
                          isAll && colIdx === 4
                            ? tx.type === 'credit'
                              ? 'B91C1C'
                              : '047857'
                            : '1E293B',
                      }),
                    ],
                  }),
                ],
                shading: { fill: idx % 2 === 0 ? 'FFFFFF' : 'F8FAFC' },
              })
          ),
        })
      );
    });
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows,
    }),
    new Paragraph({
      text: `Bunty Kirana Store Digital Khata Ledger System • Generated ${options.generatedDateStr}`,
      spacing: { before: 240 },
      alignment: AlignmentType.CENTER,
    })
  );

  const doc = new Document({
    sections: [{ children }],
  });

  return await Packer.toBlob(doc);
}

/**
 * 5. PDF Statement (.pdf)
 * Generated via jsPDF + autoTable for pixel-perfect printable A4 documents.
 * Conditionally renders summary boxes based strictly on options.statementType.
 */
export function generateStatementPDF(options: StatementOptions): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 14;

  // Header: Shop Name & Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(146, 64, 14); // amber-800
  doc.text(options.shopName, 14, y);

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59); // slate-800
  const statementTitle = getStatementTitle(options.statementType, options.customerInfo?.name);
  doc.text(statementTitle, 14, y);

  if (options.customerInfo) {
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Customer: ${options.customerInfo.name}   |   Mobile: ${options.customerInfo.phone}`, 14, y);

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated: ${options.generatedDateStr}`, 14, y);
  } else {
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(`Period: ${options.periodLabel}   |   Generated: ${options.generatedDateStr}`, 14, y);
  }

  // Line separator
  y += 4;
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.5);
  doc.line(14, y, pageWidth - 14, y);

  // Summary Stat Cards - Strictly conditional based on options.statementType!
  y += 5;
  const boxHeight = 15;

  if (options.statementType === 'all') {
    // 3 Cards: Credit, Collected, Net Difference
    const boxWidth = (pageWidth - 28 - 8) / 3;

    // Box 1: Credit Given
    doc.setFillColor(254, 242, 242); // red-50
    doc.setDrawColor(254, 202, 202); // red-200
    doc.roundedRect(14, y, boxWidth, boxHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(185, 28, 28); // red-700
    doc.text('TOTAL CREDIT GIVEN', 17, y + 5);
    doc.setFontSize(11);
    doc.text(`Rs. ${formatAmount(options.creditGiven)}`, 17, y + 11);

    // Box 2: Collected
    const box2X = 14 + boxWidth + 4;
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(167, 243, 208); // emerald-200
    doc.roundedRect(box2X, y, boxWidth, boxHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(4, 120, 87); // emerald-700
    doc.text('TOTAL COLLECTED', box2X + 3, y + 5);
    doc.setFontSize(11);
    doc.text(`Rs. ${formatAmount(options.collected)}`, box2X + 3, y + 11);

    // Box 3: Net Difference
    const box3X = box2X + boxWidth + 4;
    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.roundedRect(box3X, y, boxWidth, boxHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105); // slate-600
    const netDiff = options.creditGiven - options.collected;
    doc.text('NET DIFFERENCE', box3X + 3, y + 5);
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(`Rs. ${formatAmount(netDiff)}`, box3X + 3, y + 11);

    y += boxHeight + 4;
  } else if (options.statementType === 'credit') {
    // Single prominent card for CREDIT ONLY (Fixes screenshot 6 bug!)
    const singleWidth = pageWidth - 28;
    doc.setFillColor(254, 242, 242); // red-50
    doc.setDrawColor(254, 202, 202); // red-200
    doc.roundedRect(14, y, singleWidth, boxHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28); // red-700
    doc.text('TOTAL CREDIT GIVEN', 18, y + 5);
    doc.setFontSize(13);
    doc.text(`Rs. ${formatAmount(options.creditGiven)}`, 18, y + 11.5);

    // Right-aligned transaction count
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(153, 27, 27);
    doc.text(`Total Credit Entries: ${options.transactions.length}`, pageWidth - 18, y + 9, { align: 'right' });

    y += boxHeight + 4;
  } else {
    // Single prominent card for PAYMENT RECEIVED ONLY (Fixes screenshot 6 bug!)
    const singleWidth = pageWidth - 28;
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(167, 243, 208); // emerald-200
    doc.roundedRect(14, y, singleWidth, boxHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(4, 120, 87); // emerald-700
    doc.text('TOTAL PAYMENTS COLLECTED', 18, y + 5);
    doc.setFontSize(13);
    doc.text(`Rs. ${formatAmount(options.collected)}`, 18, y + 11.5);

    // Right-aligned transaction count
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(6, 95, 70);
    doc.text(`Total Payment Entries: ${options.transactions.length}`, pageWidth - 18, y + 9, { align: 'right' });

    y += boxHeight + 4;
  }

  // Table Data
  const isAll = options.statementType === 'all';
  const head = isAll
    ? [['#', 'Date', 'Customer Name', 'Mobile', 'Type', 'Amount', 'Note']]
    : [['#', 'Date', 'Customer Name', 'Mobile', options.statementType === 'credit' ? 'Credit Amount' : 'Collected Amount', 'Note']];

  const body = options.transactions.map((tx, idx) => {
    if (isAll) {
      return [
        String(idx + 1),
        tx.date,
        tx.customerName,
        tx.phone,
        tx.type === 'credit' ? 'Credit' : 'Payment',
        `Rs. ${formatAmount(tx.amount)}`,
        tx.note || '-',
      ];
    }
    return [
      String(idx + 1),
      tx.date,
      tx.customerName,
      tx.phone,
      `Rs. ${formatAmount(tx.amount)}`,
      tx.note || '-',
    ];
  });

  autoTable(doc, {
    startY: y,
    head: head,
    body: body,
    theme: 'striped',
    headStyles: {
      fillColor: [146, 64, 14], // amber-800
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold',
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: 2,
    },
    columnStyles: isAll
      ? {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 24 },
          2: { cellWidth: 40, fontStyle: 'bold' },
          3: { cellWidth: 28 },
          4: { cellWidth: 20 },
          5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
          6: { cellWidth: 'auto' },
        }
      : {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 25 },
          2: { cellWidth: 48, fontStyle: 'bold' },
          3: { cellWidth: 28 },
          4: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
          5: { cellWidth: 'auto' },
        },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      // Style Amount / Type colors
      if (data.section === 'body') {
        const rowData = options.transactions[data.row.index];
        if (rowData) {
          if (isAll) {
            if (data.column.index === 4 || data.column.index === 5) {
              if (rowData.type === 'credit') {
                data.cell.styles.textColor = [185, 28, 28]; // red
              } else {
                data.cell.styles.textColor = [4, 120, 87]; // green
              }
            }
          } else {
            if (data.column.index === 4) {
              if (options.statementType === 'credit') {
                data.cell.styles.textColor = [185, 28, 28]; // red
              } else {
                data.cell.styles.textColor = [4, 120, 87]; // green
              }
            }
          }
        }
      }
    },
    margin: { left: 14, right: 14 },
    didDrawPage: (_data) => {
      // Footer page numbering
      const str = `Page ${doc.getNumberOfPages()} • Generated by Hisaab (${options.shopName})`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(str, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
    },
  });

  return doc.output('blob');
}

/**
 * Universal browser file trigger helper
 */
export function downloadStatementBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 400);
}
