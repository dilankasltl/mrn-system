import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import MRN from '@/models/MRN';
import { verifyApprovalToken } from '@/lib/approvalToken';
import { sendSupervisorApprovalWhatsApp, sendNiranjanApprovalWhatsApp } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

async function findMRNByNo(mrnNo) {
  if (!mrnNo) return null;
  const clean = decodeURIComponent(mrnNo).trim();
  return await MRN.findOne({ mrnNo: { $regex: new RegExp(`^${clean}$`, 'i') } });
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const mrnNo = searchParams.get('mrn');
    const role = searchParams.get('role');
    const token = searchParams.get('token');

    if (!['supervisor', 'niranjan', 'vinod'].includes(role) || !verifyApprovalToken(mrnNo, role, token)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unauthorized approval link.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const mrn = await findMRNByNo(mrnNo);
    if (!mrn) {
      return NextResponse.json({ success: false, error: 'MRN not found.' }, { status: 404 });
    }

    const approverName =
      role === 'supervisor' ? 'Mr. Dhammika' : role === 'niranjan' ? 'Mr. Niranjan' : 'Mr. Vinod';

    return NextResponse.json({
      success: true,
      role,
      approverName,
      mrn,
    });
  } catch (error) {
    console.error('Quick approve GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { mrnNo, role, token, action = 'approve', comments = '' } = body;

    if (!['supervisor', 'niranjan', 'vinod'].includes(role) || !verifyApprovalToken(mrnNo, role, token)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unauthorized approval link.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const mrn = await findMRNByNo(mrnNo);
    if (!mrn) {
      return NextResponse.json({ success: false, error: 'MRN not found.' }, { status: 404 });
    }

    if (mrn.isLocked || mrn.status === 'ISSUED') {
      return NextResponse.json(
        { success: false, error: 'This MRN is already issued and locked.' },
        { status: 400 }
      );
    }

    if (role !== 'supervisor' && !mrn.supervisorApproval?.approved) {
      return NextResponse.json(
        { success: false, error: 'Department Head approval must be completed first.' },
        { status: 400 }
      );
    }

    const approverName =
      role === 'supervisor' ? 'Mr. Dhammika' : role === 'niranjan' ? 'Mr. Niranjan' : 'Mr. Vinod';
    const now = new Date();

    if (action === 'reject') {
      mrn.status = 'REJECTED';
      const rejectNote = `Rejected by ${approverName}${comments ? `: ${comments}` : ''}`;
      mrn.generalRemarks = mrn.generalRemarks ? `${mrn.generalRemarks} | ${rejectNote}` : rejectNote;
      await mrn.save();
      return NextResponse.json({
        success: true,
        action: 'rejected',
        message: `MRN ${mrn.mrnNo} rejected by ${approverName}.`,
        mrn,
      });
    }

    if (role === 'supervisor') {
      if (mrn.supervisorApproval?.approved) {
        return NextResponse.json({
          success: true,
          alreadyApproved: true,
          message: `MRN ${mrn.mrnNo} was already approved by ${mrn.supervisorApproval.approvedBy || 'Department Head'}.`,
          mrn,
        });
      }
      mrn.supervisorApproval = {
        approved: true,
        approvedBy: 'Mr. Dhammika',
        approvedAt: now,
        comments: comments || '',
      };
      if (mrn.vinodApproval?.approved) {
        mrn.status = 'APPROVED';
      } else if (mrn.niranjanApproval?.approved) {
        mrn.status = 'NIRANJAN_APPROVED';
      } else {
        mrn.status = 'SUPERVISOR_APPROVED';
      }
      await mrn.save();

      await sendSupervisorApprovalWhatsApp({
        mrn,
        supervisorName: 'Mr. Dhammika',
      }).catch((err) => console.error('Quick-approve WhatsApp to Mr. Niranjan failed:', err));

      return NextResponse.json({
        success: true,
        message: `MRN ${mrn.mrnNo} approved by Mr. Dhammika! WhatsApp sent to Mr. Niranjan.`,
        mrn,
      });
    }

    if (role === 'niranjan') {
      if (mrn.niranjanApproval?.approved) {
        return NextResponse.json({
          success: true,
          alreadyApproved: true,
          message: `MRN ${mrn.mrnNo} was already approved by Mr. Niranjan.`,
          mrn,
        });
      }
      mrn.niranjanApproval = {
        approved: true,
        approvedBy: 'Mr. Niranjan',
        approvedAt: now,
        comments: comments || '',
      };
      mrn.status = mrn.vinodApproval?.approved ? 'APPROVED' : 'NIRANJAN_APPROVED';
      await mrn.save();

      await sendNiranjanApprovalWhatsApp({
        mrn,
        approverName: 'Mr. Niranjan',
        comments: comments || '',
      }).catch((err) => console.error('Quick-approve WhatsApp to Mr. Vinod failed:', err));

      return NextResponse.json({
        success: true,
        message: `MRN ${mrn.mrnNo} approved by Mr. Niranjan! WhatsApp sent to Mr. Vinod.`,
        mrn,
      });
    }

    // role === 'vinod'
    if (mrn.vinodApproval?.approved) {
      return NextResponse.json({
        success: true,
        alreadyApproved: true,
        message: `MRN ${mrn.mrnNo} was already approved by Mr. Vinod.`,
        mrn,
      });
    }

    const niranjanDone = Boolean(mrn.niranjanApproval?.approved);
    mrn.vinodApproval = {
      approved: true,
      approvedBy: 'Mr. Vinod',
      approvedAt: now,
      comments: comments || '',
      withoutNiranjan: !niranjanDone,
    };
    mrn.status = 'APPROVED';
    await mrn.save();

    return NextResponse.json({
      success: true,
      message: `MRN ${mrn.mrnNo} final approval recorded by Mr. Vinod (Stores Ready)!`,
      mrn,
    });
  } catch (error) {
    console.error('Quick approve POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
