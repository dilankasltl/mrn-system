import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import MRN from '@/models/MRN';
import mongoose from 'mongoose';
import {
  sendSupervisorApprovalWhatsApp,
  sendDhammikaPlantReviewWhatsApp,
  sendNiranjanApprovalWhatsApp,
  recordWhatsAppMessage,
  deleteMRNWhatsAppMessages,
} from '@/lib/whatsapp';
import { getDhammikaNiranjanAccess } from '@/app/api/settings/route';

async function findMRN(id) {
  if (!id) return null;
  const cleanId = decodeURIComponent(id).trim();
  if (mongoose.Types.ObjectId.isValid(cleanId)) {
    const doc = await MRN.findById(cleanId);
    if (doc) return doc;
  }
  return await MRN.findOne({ mrnNo: { $regex: new RegExp(`^${cleanId}$`, 'i') } });
}

export async function POST(req, { params }) {
  try {
    await connectToDatabase();
    const { id } = params;
    const body = await req.json();
    const { approvalType, approvedBy, comments } = body;
    const mrn = await findMRN(id);
    if (!mrn) return NextResponse.json({ success: false, error: 'MRN not found' }, { status: 404 });
    if (mrn.isLocked || mrn.status === 'ISSUED') return NextResponse.json({ success: false, error: 'Cannot modify approval: MRN is already issued and locked.' }, { status: 400 });
    if (mrn.status === 'REJECTED') return NextResponse.json({ success: false, error: 'Cannot modify approval: MRN has already been rejected.' }, { status: 400 });
    const now = new Date();
    if (approvalType === 'supervisor') {
      if (mrn.supervisorApproval?.approved) {
        return NextResponse.json(
          { success: false, error: `Already approved by Department Head (${mrn.supervisorApproval.approvedBy || 'Department Head'}). Please refresh.` },
          { status: 400 }
        );
      }
      if (body.items && Array.isArray(body.items)) {
        mrn.items = body.items.filter((it) => it.description && it.description.trim() !== '').map((it, idx) => ({
          itemNo: idx + 1,
          itemCode: it.itemCode ? it.itemCode.trim() : (mrn.items[idx]?.itemCode || ''),
          description: it.description.trim(),
          requestQty: Number(it.requestQty) || 0,
          unit: it.unit ? it.unit.trim().toUpperCase() : 'Nos',
          issueQty: it.issueQty || 0,
          remarks: it.remarks ? it.remarks.trim() : '',
          isIssued: false,
        }));
      }
      mrn.supervisorApproval = { approved: true, approvedBy: approvedBy || 'Department Head', approvedAt: now, comments: comments || '' };
      if (mrn.vinodApproval?.approved) {
        mrn.status = 'APPROVED';
      } else if (mrn.niranjanApproval?.approved) {
        mrn.status = 'NIRANJAN_APPROVED';
      } else {
        mrn.status = 'SUPERVISOR_APPROVED';
      }
      await mrn.save();
      await deleteMRNWhatsAppMessages(mrn, ['supervisor']);
      // Automated WhatsApp notification to Mr. Niranjan (+94777726392)
      const niranjanRes = await sendSupervisorApprovalWhatsApp({
        mrn,
        supervisorName: approvedBy || 'Department Head',
      }).catch((err) => {
        console.error('Automated WhatsApp send failed:', err);
        return null;
      });
      recordWhatsAppMessage(mrn, 'niranjan', niranjanRes);

      // If temporary Mr. Niranjan access is enabled for Mr. Dhammika, also notify Mr. Dhammika
      if (await getDhammikaNiranjanAccess()) {
        const dhammikaRes = await sendDhammikaPlantReviewWhatsApp({
          mrn,
          supervisorName: approvedBy || 'Department Head',
        }).catch((err) => {
          console.error('Automated WhatsApp to Mr. Dhammika failed:', err);
          return null;
        });
        recordWhatsAppMessage(mrn, 'niranjan_dhammika', dhammikaRes);
      }
      await mrn.save();
      return NextResponse.json({ success: true, message: `Approval recorded successfully for ${mrn.mrnNo}`, mrn });
    } else if (approvalType === 'niranjan') {
      if (!mrn.supervisorApproval?.approved) return NextResponse.json({ success: false, error: 'Department Head approval must be completed first.' }, { status: 400 });
      if (mrn.niranjanApproval?.approved) {
        return NextResponse.json(
          { success: false, error: 'Already approved by Mr. Niranjan. Please refresh.' },
          { status: 400 }
        );
      }
      mrn.niranjanApproval = { approved: true, approvedBy: approvedBy || 'Mr. Niranjan', approvedAt: now, comments: comments || '' };
      mrn.status = mrn.vinodApproval?.approved ? 'APPROVED' : 'NIRANJAN_APPROVED';
      await deleteMRNWhatsAppMessages(mrn, ['niranjan', 'niranjan_dhammika']);
      // Automated WhatsApp notification to Mr. Vinod (+919003874004) for Final Approval
      const vinodRes = await sendNiranjanApprovalWhatsApp({
        mrn,
        approverName: approvedBy || 'Mr. Niranjan',
        comments: comments || '',
      }).catch((err) => {
        console.error('Automated WhatsApp to Mr. Vinod failed:', err);
        return null;
      });
      recordWhatsAppMessage(mrn, 'vinod', vinodRes);
      await mrn.save();
      return NextResponse.json({ success: true, message: `Approval recorded successfully for ${mrn.mrnNo}`, mrn });
    } else if (approvalType === 'vinod') {
      if (!mrn.supervisorApproval?.approved) return NextResponse.json({ success: false, error: 'Department Head approval must be completed first.' }, { status: 400 });
      if (mrn.vinodApproval?.approved) {
        return NextResponse.json(
          { success: false, error: 'Already approved by Mr. Vinod. Please refresh.' },
          { status: 400 }
        );
      }
      const niranjanDone = Boolean(mrn.niranjanApproval?.approved);
      mrn.vinodApproval = { approved: true, approvedBy: approvedBy || 'Mr. Vinod', approvedAt: now, comments: comments || '', withoutNiranjan: !niranjanDone };
      mrn.status = 'APPROVED';
      await deleteMRNWhatsAppMessages(mrn, ['vinod', 'niranjan', 'niranjan_dhammika']);
    } else if (approvalType === 'reject') {
      mrn.status = 'REJECTED';
      if (comments) mrn.generalRemarks = `${mrn.generalRemarks ? mrn.generalRemarks + ' | ' : ''}Rejected by ${approvedBy || 'Management'}: ${comments}`;
      await deleteMRNWhatsAppMessages(mrn);
    } else {
      return NextResponse.json({ success: false, error: 'Invalid approval type' }, { status: 400 });
    }
    await mrn.save();
    return NextResponse.json({ success: true, message: `Approval recorded successfully for ${mrn.mrnNo}`, mrn });
  } catch (error) {
    console.error('Approval error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
