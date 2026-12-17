import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import MRN from '@/models/MRN';
import { buildAuditWorkbook } from '@/lib/buildAuditWorkbook';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const department = searchParams.get('department');
    const status = searchParams.get('status');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const approvedBy = searchParams.get('approvedBy');

    const andConditions = [];

    if (department && department !== 'ALL') {
      andConditions.push({ department });
    }

    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      andConditions.push({ date: { $gte: start, $lte: end } });
    } else if (startDate) {
      const start = new Date(startDate);
      andConditions.push({ date: { $gte: start } });
    } else if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      andConditions.push({ date: { $lte: end } });
    }

    if (approvedBy) {
      andConditions.push({
        'supervisorApproval.approved': true,
        'supervisorApproval.approvedBy': { $regex: new RegExp(approvedBy, 'i') },
      });
    }

    if (status && status !== 'ALL') {
      if (status === 'ISSUED') {
        andConditions.push({ $or: [{ status: 'ISSUED' }, { isLocked: true }] });
      } else {
        andConditions.push({ status });
      }
    }

    const query = andConditions.length > 0 ? { $and: andConditions } : {};
    const mrns = await MRN.find(query).sort({ createdAt: -1 }).lean();

    const dateRangeLabel =
      startDate && endDate ? `${startDate}_to_${endDate}` : startDate || endDate || 'All Dates';
    const workbook = await buildAuditWorkbook(mrns, {
      department: department || 'All',
      dateRangeLabel,
    });
    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="MRN_Export_${Date.now()}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
