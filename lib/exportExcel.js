import ExcelJS from 'exceljs';
import { buildAuditWorkbook } from '@/lib/buildAuditWorkbook';

export async function exportMRNsToExcel(
  mrns,
  { title = 'Sundaram_MRN_Report', department = 'All', dateRangeLabel = '' } = {}
) {
  if (!mrns || mrns.length === 0) {
    alert('No MRN records to export.');
    return;
  }

  const workbook = await buildAuditWorkbook(mrns, {
    department,
    dateRangeLabel,
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const dateSuffix = new Date().toISOString().slice(0, 10);
  const cleanDept = String(department || 'All').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${title}_${cleanDept}_${dateRangeLabel ? `${dateRangeLabel}_` : ''}${dateSuffix}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportItemWiseToExcel(
  items = [],
  { department = 'All', dateRangeLabel = 'All Time', showDeptBreakdown = false } = {}
) {
  if (!items || items.length === 0) {
    alert('No item records to export.');
    return;
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Sundaram Lanka Tyres LTD. — MRN Portal';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Item-Wise Summary', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const cols = [
    { header: '#', key: 'seq', width: 6 },
    { header: 'Item Code', key: 'itemCode', width: 16 },
    { header: 'Item Name', key: 'description', width: 42 },
    { header: 'Unit', key: 'unit', width: 10 },
    { header: 'Requested Qty', key: 'totalRequested', width: 15 },
    { header: 'Stores Issued Qty', key: 'totalIssued', width: 17 },
    { header: 'MRN Count', key: 'mrnCount', width: 12 },
  ];
  if (showDeptBreakdown) {
    cols.push({ header: 'Department-Wise Breakdown', key: 'deptBreakdown', width: 46 });
  }

  sheet.columns = cols.map((c) => ({ key: c.key, width: c.width }));
  const lastCol = sheet.getColumn(cols.length).letter;

  // Title Block
  sheet.mergeCells(`A1:${lastCol}1`);
  sheet.getRow(1).height = 28;
  const c1 = sheet.getCell('A1');
  c1.value = 'SUNDARAM LANKA TYRES LTD. — ITEM-WISE CONSUMPTION REPORT';
  c1.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  c1.alignment = { vertical: 'middle', horizontal: 'center' };

  const totalReq = items.reduce((s, it) => s + (Number(it.totalRequested) || 0), 0);
  const totalIss = items.reduce((s, it) => s + (Number(it.totalIssued) || 0), 0);

  sheet.mergeCells(`A2:${lastCol}2`);
  sheet.getRow(2).height = 20;
  const c2 = sheet.getCell('A2');
  c2.value = `Department Scope: ${department || 'All'}   |   Period: ${dateRangeLabel || 'All Time'}   |   Unique Items: ${items.length}   |   Total Req. Qty: ${totalReq.toLocaleString()}   |   Total Issued Qty: ${totalIss.toLocaleString()}`;
  c2.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF334155' } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  sheet.getRow(3).height = 6;
  sheet.getRow(4).height = 6;

  // Header Row (Row 5)
  const headerRow = sheet.getRow(5);
  headerRow.height = 28;
  cols.forEach((c, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0F172A' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });
  sheet.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5, column: cols.length },
  };

  items.forEach((it, idx) => {
    const row = sheet.getRow(6 + idx);
    const bgHex = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
    const deptText = showDeptBreakdown
      ? (it.departments || [])
          .map((d) => `${d.department}: Req ${d.requested} / Iss ${d.issued}`)
          .join(' | ')
      : '';

    const values = [
      idx + 1,
      it.itemCode || '-',
      it.description || '',
      it.unit || 'NOS',
      Number(it.totalRequested) || 0,
      Number(it.totalIssued) || 0,
      Number(it.mrnCount) || 0,
    ];
    if (showDeptBreakdown) values.push(deptText);

    values.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = val;
      cell.font = { name: 'Calibri', size: 9.5, bold: cIdx === 1 || cIdx === 2, color: { argb: 'FF1E293B' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };

      if (cIdx === 0 || cIdx === 1 || cIdx === 3 || cIdx === 6) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (cIdx === 4 || cIdx === 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = Number.isInteger(Number(val)) ? '#,##0' : '#,##0.##';
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
    });
    row.height = 22;
  });

  // Totals Row
  const totRow = sheet.getRow(6 + items.length);
  totRow.height = 24;
  for (let c = 1; c <= cols.length; c++) {
    const cell = totRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF334155' } },
      bottom: { style: 'double', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }
  totRow.getCell(3).value = `GRAND TOTAL (${items.length} Unique Items)`;
  totRow.getCell(5).value = totalReq;
  totRow.getCell(5).numFmt = Number.isInteger(totalReq) ? '#,##0' : '#,##0.##';
  totRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
  totRow.getCell(6).value = totalIss;
  totRow.getCell(6).numFmt = Number.isInteger(totalIss) ? '#,##0' : '#,##0.##';
  totRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateSuffix = new Date().toISOString().slice(0, 10);
  const cleanDept = String(department || 'All').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `Item_Wise_Report_${cleanDept}_${dateSuffix}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
