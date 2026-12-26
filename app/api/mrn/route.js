import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import MRN from '@/models/MRN';
import Department from '@/models/Department';
import { generateUniqueMRNNo } from '@/lib/generateMrnNo';
import { isSameSupervisor } from '@/lib/supervisorUtils';
import { sendDhammikaNewMRNWhatsApp, recordWhatsAppMessage } from '@/lib/whatsapp';
import { getDhammikaNiranjanAccess, getDhammikaDeptHeadAccess } from '@/app/api/settings/route';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const department = searchParams.get('department');
    const status = searchParams.get('status');
    const role = searchParams.get('role');
    const userDept = searchParams.get('userDept');
    const search = searchParams.get('search');
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam, 10) : 0;
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const approvedBy = searchParams.get('approvedBy');
    const approvalFilter = searchParams.get('approvalFilter'); // 'my_approvals', 'pending_me', etc.

    const andConditions = [];

    // Department isolation:
    // A department user MUST ONLY see their own department's MRNs in the table/list
    if (role === 'department') {
      const lockedDept = userDept || department;
      if (lockedDept && lockedDept !== 'ALL') {
        andConditions.push({ department: lockedDept });
      }
    } else if (role === 'supervisor') {
      const supervisorDepts = searchParams.get('supervisorDepts');
      const dhammikaActing = searchParams.get('dhammikaActing') === '1' && (await getDhammikaNiranjanAccess());

      if (department && department !== 'ALL') {
        andConditions.push({ department });
        if (dhammikaActing) {
          // If filtering a non-supervised department while acting as Niranjan, only show Dept Head approved
          const depts = supervisorDepts ? supervisorDepts.split(',').map((s) => s.trim()).filter(Boolean) : [];
          if (!depts.includes(department)) {
            andConditions.push({ 'supervisorApproval.approved': true });
          }
        }
      } else if (supervisorDepts) {
        const depts = supervisorDepts.split(',').map((s) => s.trim()).filter(Boolean);
        if (dhammikaActing) {
          andConditions.push({
            $or: [{ department: { $in: depts } }, { 'supervisorApproval.approved': true }],
          });
        } else if (depts.length > 0) {
          andConditions.push({ department: { $in: depts } });
        }
      } else if (userDept && userDept !== 'ALL') {
        if (dhammikaActing) {
          andConditions.push({
            $or: [{ department: userDept }, { 'supervisorApproval.approved': true }],
          });
        } else {
          andConditions.push({ department: userDept });
        }
      }
    } else {
      if (department && department !== 'ALL') {
        andConditions.push({ department });
      }
    }

    // Management Isolation: Mr. Niranjan and Mr. Vinod can ONLY view MRNs after Supervisor has approved them!
    if (role === 'management_niranjan' || role === 'management_vinod') {
      andConditions.push({ 'supervisorApproval.approved': true });
    }

    // Date filtering (day, date range, month, or year)
    if (startDate && endDate) {
      const start = new Date(startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`);
      const end = new Date(endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`);
      andConditions.push({ date: { $gte: start, $lte: end } });
    } else if (startDate) {
      const start = new Date(startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`);
      andConditions.push({ date: { $gte: start } });
    } else if (endDate) {
      const end = new Date(endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`);
      andConditions.push({ date: { $lte: end } });
    }

    // Role-specific Approval Filters
    if (approvalFilter === 'my_approvals') {
      if (role === 'supervisor' && approvedBy) {
        andConditions.push({
          'supervisorApproval.approved': true,
          'supervisorApproval.approvedBy': { $regex: new RegExp(approvedBy, 'i') },
        });
      } else if (role === 'management_niranjan') {
        andConditions.push({ 'niranjanApproval.approved': true });
      } else if (role === 'management_vinod') {
        andConditions.push({ 'vinodApproval.approved': true });
      } else if (role === 'stores') {
        andConditions.push({ 'storesIssue.issued': true });
      }
    }

    // Status filter
    if (status && status !== 'ALL') {
      if (status === 'PENDING_MANAGEMENT') {
        andConditions.push({
          status: { $in: ['SUPERVISOR_APPROVED', 'NIRANJAN_APPROVED', 'VINOD_APPROVED'] },
          'storesIssue.issued': { $ne: true },
        });
      } else if (status === 'ISSUED') {
        andConditions.push({
          $or: [{ status: 'ISSUED' }, { isLocked: true }],
        });
      } else if (status === 'READY_TO_ISSUE' || status === 'APPROVED') {
        andConditions.push({
          'supervisorApproval.approved': true,
          $or: [{ 'vinodApproval.approved': true }, { status: 'APPROVED' }],
          'storesIssue.issued': { $ne: true },
        });
      } else {
        andConditions.push({ status });
      }
    }

    // Role-specific status conveniences
    if (role === 'management_niranjan' && status === 'PENDING_MY_APPROVAL') {
      andConditions.push({
        'supervisorApproval.approved': true,
        'niranjanApproval.approved': false,
        status: { $nin: ['REJECTED', 'ISSUED'] },
      });
    } else if (role === 'management_vinod' && status === 'PENDING_MY_APPROVAL') {
      andConditions.push({
        'supervisorApproval.approved': true,
        'vinodApproval.approved': false,
        status: { $nin: ['REJECTED', 'ISSUED'] },
      });
    } else if (role === 'stores') {
      if (status === 'READY_TO_ISSUE') {
        andConditions.push({
          'supervisorApproval.approved': true,
          $or: [{ 'vinodApproval.approved': true }, { status: 'APPROVED' }],
          'storesIssue.issued': { $ne: true },
        });
      }
    }

    // Search query
    if (search && search.trim()) {
      const s = search.trim();
      const regex = new RegExp(s, 'i');
      andConditions.push({
        $or: [
          { mrnNo: regex },
          { department: regex },
          { requestedBy: regex },
          { 'items.description': regex },
        ],
      });
    }

    const query = andConditions.length > 0 ? { $and: andConditions } : {};

    let mrnQuery = MRN.find(query).sort({ createdAt: -1 });
    if (limit > 0) {
      mrnQuery = mrnQuery.limit(limit);
    }
    const mrns = await mrnQuery.lean();

    return NextResponse.json({ success: true, count: mrns.length, mrns });
  } catch (error) {
    console.error('Fetch MRNs error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { department, requestedBy, date, generalRemarks, items } = body;

    if (!department || !department.trim()) {
      return NextResponse.json({ success: false, error: 'Department is required' }, { status: 400 });
    }
    if (!requestedBy || !requestedBy.trim()) {
      return NextResponse.json({ success: false, error: 'Requester name is required' }, { status: 400 });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one item is required in MRN' }, { status: 400 });
    }

    const sanitizedItems = items
      .filter((item) => item.description && item.description.trim())
      .map((item, idx) => ({
        itemNo: item.itemNo || idx + 1,
        itemCode: item.itemCode ? item.itemCode.trim() : '',
        description: item.description.trim(),
        requestQty: Number(item.requestQty) || 0,
        unit: item.unit ? item.unit.trim() : 'Nos',
        issueQty: 0,
        remarks: item.remarks ? item.remarks.trim() : '',
        isIssued: false,
      }));

    if (sanitizedItems.length === 0) {
      return NextResponse.json({ success: false, error: 'Please enter a description for at least one item' }, { status: 400 });
    }

    const mrnNo = await generateUniqueMRNNo(department.trim());

    const newMRN = await MRN.create({
      mrnNo,
      department: department.trim(),
      requestedBy: requestedBy.trim(),
      date: date ? new Date(date) : new Date(),
      generalRemarks: generalRemarks ? generalRemarks.trim() : '',
      items: sanitizedItems,
      status: 'PENDING_SUPERVISOR',
      supervisorApproval: { approved: false },
      niranjanApproval: { approved: false },
      vinodApproval: { approved: false, withoutNiranjan: false },
      storesIssue: { issued: false },
      isLocked: false,
    });

    // Notify Mr. Dhammika via WhatsApp if he is assigned as Department Head for this department
    try {
      const deptDoc = await Department.findOne({ name: newMRN.department }).select('supervisors').lean();
      const isDhammikaAssigned = (deptDoc?.supervisors || []).some((s) =>
        isSameSupervisor(s.name, 'Mr. Dhammika')
      );
      if (isDhammikaAssigned && (await getDhammikaDeptHeadAccess())) {
        const waRes = await sendDhammikaNewMRNWhatsApp({ mrn: newMRN }).catch((err) => {
          console.error('WhatsApp notification to Mr. Dhammika failed:', err);
          return null;
        });
        if (waRes?.success && waRes?.idMessage) {
          recordWhatsAppMessage(newMRN, 'supervisor', waRes);
          await newMRN.save();
        }
      }
    } catch (notifyErr) {
      console.error('Error checking Dept Head WhatsApp notification:', notifyErr);
    }

    return NextResponse.json({
      success: true,
      message: `MRN ${mrnNo} generated successfully`,
      mrn: newMRN,
    });
  } catch (error) {
    console.error('Create MRN error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const role = searchParams.get('role');
    if (role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Unauthorized: Only System Admin can delete all MRNs.' }, { status: 403 });
    }
    const result = await MRN.deleteMany({});
    return NextResponse.json({
      success: true,
      message: `Successfully deleted all MRNs (${result.deletedCount} items removed)`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error('Delete all MRNs error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
