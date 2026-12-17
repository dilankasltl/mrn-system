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
