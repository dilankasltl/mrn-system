import ExcelJS from 'exceljs';

function formatDateOnly(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function formatDateTime(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function getStatusStyle(status, isLocked) {
  const effective = isLocked ? 'ISSUED' : String(status || 'PENDING_SUPERVISOR').toUpperCase();
  if (effective === 'ISSUED') {
    return { text: 'ISSUED', fg: 'FF065F46', bg: 'FFD1FAE5' };
  }
  if (effective === 'APPROVED') {
    return { text: 'APPROVED', fg: 'FF1E40AF', bg: 'FFDBEAFE' };
  }
  if (effective === 'REJECTED') {
    return { text: 'REJECTED', fg: 'FF991B1B', bg: 'FFFEE2E2' };
  }
  if (effective === 'NIRANJAN_APPROVED') {
    return { text: 'NIRANJAN APPROVED', fg: 'FF3730A3', bg: 'FFE0E7FF' };
  }
  if (effective === 'SUPERVISOR_APPROVED') {
    return { text: 'DEPT HEAD APPROVED', fg: 'FF92400E', bg: 'FFFEF3C7' };
  }
  return { text: effective.replace(/_/g, ' '), fg: 'FF92400E', bg: 'FFFEF3C7' };
}

function applyTitleBlock(sheet, colCount, subtitle, metaLine) {
  const lastCol = sheet.getColumn(colCount).letter;

  // Row 1: Company Header
  sheet.mergeCells(`A1:${lastCol}1`);
  const r1 = sheet.getRow(1);
  r1.height = 28;
  const c1 = sheet.getCell('A1');
  c1.value = 'SUNDARAM LANKA TYRES LTD. — MATERIAL REQUEST NOTE (MRN) AUDIT REPORT';
  c1.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  c1.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 2: Subtitle
  sheet.mergeCells(`A2:${lastCol}2`);
  const r2 = sheet.getRow(2);
  r2.height = 20;
  const c2 = sheet.getCell('A2');
  c2.value = subtitle;
  c2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFE2E8F0' } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  c2.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 3: Metadata Bar
  sheet.mergeCells(`A3:${lastCol}3`);
  const r3 = sheet.getRow(3);
  r3.height = 20;
  const c3 = sheet.getCell('A3');
  c3.value = metaLine;
  c3.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF334155' } };
  c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  c3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  c3.border = {
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // Row 4: Spacer
  sheet.getRow(4).height = 8;
}

function styleHeaderRow(row) {
  row.height = 30;
  row.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });
}

export async function buildAuditWorkbook(
  mrns = [],
  { department = 'All', dateRangeLabel = '' } = {}
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Sundaram Lanka Tyres LTD. — MRN Portal';
  workbook.created = new Date();

  const generatedStr = formatDateTime(new Date());
  const totalLines = mrns.reduce(
    (sum, m) => sum + (m.items && m.items.length > 0 ? m.items.length : 1),
    0
  );
  const totalReqAll = mrns.reduce(
    (sum, m) => sum + (m.items || []).reduce((s, it) => s + (Number(it.requestQty) || 0), 0),
    0
  );
  const totalIssuedAll = mrns.reduce(
    (sum, m) => sum + (m.items || []).reduce((s, it) => s + (Number(it.issueQty) || 0), 0),
    0
  );
  const formatQty = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

  const metaLine = `Department Scope: ${department || 'All'}   |   Period: ${
    dateRangeLabel || 'All Dates'
  }   |   Total MRNs: ${mrns.length}   |   Total Line Items: ${totalLines}   |   Total Req. Qty: ${formatQty(
    totalReqAll
  )}   |   Total Issued Qty: ${formatQty(totalIssuedAll)}   |   Generated: ${generatedStr}`;

  // =========================================================================
  // SHEET 1: MRN SUMMARY (One row per MRN — Audit Register)
  // =========================================================================
  const summarySheet = workbook.addWorksheet('MRN Summary', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const summaryCols = [
    { header: '#', key: 'seq', width: 6 },
    { header: 'MRN No', key: 'mrnNo', width: 16 },
    { header: 'Request Date', key: 'date', width: 13 },
    { header: 'Department', key: 'department', width: 21 },
    { header: 'Requested By', key: 'requestedBy', width: 18 },
    { header: 'Status', key: 'status', width: 20 },
    { header: 'Items', key: 'itemCount', width: 8 },
    { header: 'Total Req. Qty', key: 'totalReq', width: 14 },
    { header: 'Total Issued Qty', key: 'totalIssued', width: 15 },
    { header: 'Dept. Head Sign-Off', key: 'supSign', width: 28 },
    { header: 'Plant Approval (Mr. Niranjan)', key: 'nirSign', width: 26 },
    { header: 'Final Approval (Mr. Vinod)', key: 'vinSign', width: 28 },
    { header: 'Stores Issue Sign-Off', key: 'strSign', width: 28 },
    { header: 'General Remarks', key: 'generalRemarks', width: 26 },
  ];

  summarySheet.columns = summaryCols.map((c) => ({ key: c.key, width: c.width }));
  applyTitleBlock(
    summarySheet,
    summaryCols.length,
    'MRN REGISTER SUMMARY (ONE ROW PER MRN)',
    metaLine
  );

  const summaryHeaderRow = summarySheet.getRow(5);
  summaryCols.forEach((c, idx) => {
    summaryHeaderRow.getCell(idx + 1).value = c.header;
  });
  styleHeaderRow(summaryHeaderRow);
  summarySheet.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5, column: summaryCols.length },
  };

  let sumTotalItems = 0;
  let sumTotalReq = 0;
  let sumTotalIssued = 0;

  mrns.forEach((m, idx) => {
    const items = m.items || [];
    const reqSum = items.reduce((s, it) => s + (Number(it.requestQty) || 0), 0);
    const issSum = items.reduce((s, it) => s + (Number(it.issueQty) || 0), 0);

    sumTotalItems += items.length;
    sumTotalReq += reqSum;
    sumTotalIssued += issSum;

    const supSign = m.supervisorApproval?.approved
      ? `${m.supervisorApproval.approvedBy || 'Dept. Head'} (${formatDateTime(m.supervisorApproval.approvedAt)})`
      : 'PENDING';
    const nirSign = m.niranjanApproval?.approved
      ? `${m.niranjanApproval.approvedBy || 'Mr. Niranjan'} (${formatDateTime(m.niranjanApproval.approvedAt)})`
      : m.vinodApproval?.withoutNiranjan
      ? 'BYPASSED'
      : 'PENDING';
    const vinSign = m.vinodApproval?.approved
      ? `${m.vinodApproval.approvedBy || 'Mr. Vinod'} (${formatDateTime(m.vinodApproval.approvedAt)})${
          m.vinodApproval.withoutNiranjan ? ' [Direct]' : ''
        }`
      : 'PENDING';
    const strSign =
      m.storesIssue?.issued || m.isLocked
        ? `${m.storesIssue?.issuedBy || 'Stores'} (${formatDateTime(m.storesIssue?.issuedAt)})`
        : 'PENDING';

    const statusInfo = getStatusStyle(m.status, m.isLocked);
    const rowIdx = 6 + idx;
    const row = summarySheet.getRow(rowIdx);
    const bgHex = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';

    const values = [
      idx + 1,
      m.mrnNo || '',
      formatDateOnly(m.date),
      m.department || '',
      m.requestedBy || '',
      statusInfo.text,
      items.length,
      reqSum,
      issSum,
      supSign,
      nirSign,
      vinSign,
      strSign,
      m.generalRemarks || '',
    ];

    values.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = val;
      cell.font = { name: 'Calibri', size: 9.5, bold: cIdx === 1, color: { argb: 'FF1E293B' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };

      if (cIdx === 0 || cIdx === 1 || cIdx === 2 || cIdx === 6) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (cIdx === 7 || cIdx === 8) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = Number.isInteger(Number(val)) ? '#,##0' : '#,##0.##';
      } else if (cIdx === 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: statusInfo.fg } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusInfo.bg } };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
    });
    row.height = 22;
  });

  // Summary Totals Row
  const sumTotRow = summarySheet.getRow(6 + mrns.length);
  sumTotRow.height = 24;
  for (let c = 1; c <= summaryCols.length; c++) {
    const cell = sumTotRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF334155' } },
      bottom: { style: 'double', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }
  sumTotRow.getCell(2).value = `TOTAL (${mrns.length} MRNs)`;
  sumTotRow.getCell(7).value = sumTotalItems;
  sumTotRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };
  sumTotRow.getCell(8).value = sumTotalReq;
  sumTotRow.getCell(8).numFmt = Number.isInteger(sumTotalReq) ? '#,##0' : '#,##0.##';
  sumTotRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' };
  sumTotRow.getCell(9).value = sumTotalIssued;
  sumTotRow.getCell(9).numFmt = Number.isInteger(sumTotalIssued) ? '#,##0' : '#,##0.##';
  sumTotRow.getCell(9).alignment = { vertical: 'middle', horizontal: 'right' };

  // =========================================================================
  // SHEET 2: MRN LINE DETAILS (Full Item-by-Item Audit Trail)
  // =========================================================================
  const detailSheet = workbook.addWorksheet('MRN Line Details', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const detailCols = [
    { header: '#', key: 'seq', width: 6 },
    { header: 'MRN No', key: 'mrnNo', width: 16 },
    { header: 'Request Date', key: 'date', width: 13 },
    { header: 'Department', key: 'department', width: 20 },
    { header: 'Requested By', key: 'requestedBy', width: 17 },
    { header: 'Status', key: 'status', width: 19 },
    { header: 'Line #', key: 'lineNo', width: 7 },
    { header: 'Item Code', key: 'itemCode', width: 15 },
    { header: 'Item Description', key: 'description', width: 36 },
    { header: 'UoM', key: 'unit', width: 8 },
    { header: 'Req. Qty', key: 'requestQty', width: 11 },
    { header: 'Issued Qty', key: 'issueQty', width: 11 },
    { header: 'Balance Qty', key: 'balanceQty', width: 11 },
    { header: 'Item Remarks', key: 'itemRemarks', width: 22 },
    { header: 'Dept. Head Status', key: 'supStatus', width: 15 },
    { header: 'Dept. Head Name', key: 'supName', width: 17 },
    { header: 'Dept. Head At', key: 'supAt', width: 17 },
    { header: 'Plant Approval (Niranjan)', key: 'nirStatus', width: 17 },
    { header: 'Plant Approved At', key: 'nirAt', width: 17 },
    { header: 'Final Approval (Vinod)', key: 'vinStatus', width: 17 },
    { header: 'Final Approved At', key: 'vinAt', width: 17 },
    { header: 'Direct (No Niranjan)', key: 'withoutNiranjan', width: 15 },
    { header: 'Stores Issued', key: 'storesIssued', width: 13 },
    { header: 'Stores Officer', key: 'storesOfficer', width: 17 },
    { header: 'Stores Issue At', key: 'storesAt', width: 17 },
    { header: 'Stores Remarks', key: 'storesRemarks', width: 22 },
    { header: 'General Remarks', key: 'generalRemarks', width: 24 },
  ];

  detailSheet.columns = detailCols.map((c) => ({ key: c.key, width: c.width }));
  applyTitleBlock(
    detailSheet,
    detailCols.length,
    'DETAILED ITEM-BY-ITEM AUDIT LOG (GROUPED BY MRN)',
    metaLine
  );

  const detailHeaderRow = detailSheet.getRow(5);
  detailCols.forEach((c, idx) => {
    detailHeaderRow.getCell(idx + 1).value = c.header;
  });
  styleHeaderRow(detailHeaderRow);
  detailSheet.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5, column: detailCols.length },
  };

  let detailRowCursor = 6;
  let seqCounter = 0;
  let grandReqQty = 0;
  let grandIssuedQty = 0;
  let grandBalanceQty = 0;

  mrns.forEach((m, mrnIdx) => {
    const formattedDate = formatDateOnly(m.date);
    const statusInfo = getStatusStyle(m.status, m.isLocked);

    const supApproved = m.supervisorApproval?.approved ? 'APPROVED' : 'PENDING';
    const supName = m.supervisorApproval?.approvedBy || '-';
    const supAt = formatDateTime(m.supervisorApproval?.approvedAt);

    const nirApproved = m.niranjanApproval?.approved
      ? 'APPROVED'
      : m.vinodApproval?.withoutNiranjan
      ? 'BYPASSED'
      : 'PENDING';
    const nirAt = formatDateTime(m.niranjanApproval?.approvedAt);

    const vinApproved = m.vinodApproval?.approved ? 'APPROVED' : 'PENDING';
    const vinAt = formatDateTime(m.vinodApproval?.approvedAt);
    const withoutNiranjan = m.vinodApproval?.withoutNiranjan ? 'YES' : 'NO';

    const storesIssued = m.storesIssue?.issued || m.isLocked ? 'YES' : 'NO';
    const storesOfficer = m.storesIssue?.issuedBy || '-';
    const storesAt = formatDateTime(m.storesIssue?.issuedAt);
    const storesRemarks = m.storesIssue?.storesRemarks || '';

    const items = m.items && m.items.length > 0
      ? m.items
      : [{ itemNo: '-', itemCode: '-', description: 'No items listed', unit: '-', requestQty: 0, issueQty: 0, remarks: '' }];

    const groupBg = mrnIdx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';

    items.forEach((it, itemIdx) => {
      seqCounter += 1;
      const reqQty = Number(it.requestQty) || 0;
      const issQty = Number(it.issueQty) || 0;
      const balQty = reqQty - issQty;

      grandReqQty += reqQty;
      grandIssuedQty += issQty;
      grandBalanceQty += balQty;

      const row = detailSheet.getRow(detailRowCursor);
      const isFirstItemOfMRN = itemIdx === 0;

      const values = [
        seqCounter,
        m.mrnNo || '',
        formattedDate,
        m.department || '',
        m.requestedBy || '',
        statusInfo.text,
        it.itemNo || itemIdx + 1,
        it.itemCode || '-',
        it.description || '',
        it.unit || 'NOS',
        reqQty,
        issQty,
        balQty,
        it.remarks || '',
        supApproved,
        supName,
        supAt,
        nirApproved,
        nirAt,
        vinApproved,
        vinAt,
        withoutNiranjan,
        storesIssued,
        storesOfficer,
        storesAt,
        storesRemarks,
        m.generalRemarks || '',
      ];

      values.forEach((val, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = val;
        cell.font = {
          name: 'Calibri',
          size: 9.5,
          bold: cIdx === 1,
          color: { argb: 'FF1E293B' },
        };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: groupBg } };
        cell.border = {
          top: {
            style: isFirstItemOfMRN ? 'medium' : 'thin',
            color: { argb: isFirstItemOfMRN ? 'FF94A3B8' : 'FFE2E8F0' },
          },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        if ([0, 1, 2, 6, 7, 9, 14, 17, 19, 21, 22].includes(cIdx)) {
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        } else if (cIdx === 10 || cIdx === 11 || cIdx === 12) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = Number.isInteger(Number(val)) ? '#,##0' : '#,##0.##';
        } else if (cIdx === 5) {
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
          cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: statusInfo.fg } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusInfo.bg } };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        }
      });

      row.height = 22;
      detailRowCursor += 1;
    });
  });

  // Grand Totals Row on Sheet 2
  const detTotRow = detailSheet.getRow(detailRowCursor);
  detTotRow.height = 24;
  for (let c = 1; c <= detailCols.length; c++) {
    const cell = detTotRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF334155' } },
      bottom: { style: 'double', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }
  detTotRow.getCell(2).value = `GRAND TOTAL (${seqCounter} Lines)`;
  detTotRow.getCell(11).value = grandReqQty;
  detTotRow.getCell(11).numFmt = Number.isInteger(grandReqQty) ? '#,##0' : '#,##0.##';
  detTotRow.getCell(11).alignment = { vertical: 'middle', horizontal: 'right' };
  detTotRow.getCell(12).value = grandIssuedQty;
  detTotRow.getCell(12).numFmt = Number.isInteger(grandIssuedQty) ? '#,##0' : '#,##0.##';
  detTotRow.getCell(12).alignment = { vertical: 'middle', horizontal: 'right' };
  detTotRow.getCell(13).value = grandBalanceQty;
  detTotRow.getCell(13).numFmt = Number.isInteger(grandBalanceQty) ? '#,##0' : '#,##0.##';
  detTotRow.getCell(13).alignment = { vertical: 'middle', horizontal: 'right' };

  return workbook;
}
