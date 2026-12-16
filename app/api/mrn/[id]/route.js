import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import MRN from '@/models/MRN';
import mongoose from 'mongoose';

async function findMRNByIdOrNo(id) {
  if (!id) return null;
  const cleanId = decodeURIComponent(id).trim();

  // 1. Exact match on mrnNo (case-insensitive) - Plant-wide tracking
  let mrn = await MRN.findOne({
    mrnNo: { $regex: new RegExp(`^${cleanId}$`, 'i') },
  });
  if (mrn) return mrn;

  // 2. Exact match on MongoDB ObjectId (if valid 24-hex string)
  if (mongoose.Types.ObjectId.isValid(cleanId)) {
    mrn = await MRN.findById(cleanId);
    if (mrn) return mrn;
  }

  // 3. Partial match on mrnNo (e.g. user typed partial code)
  mrn = await MRN.findOne({
    mrnNo: { $regex: new RegExp(cleanId, 'i') },
  });
  return mrn;
}

export async function GET(req, { params }) {
  try {
    await connectToDatabase();
    const { id } = params;
    const mrn = await findMRNByIdOrNo(id);
    if (!mrn) {
      return NextResponse.json({ success: false, error: `MRN '${id}' not found.` }, { status: 404 });
    }
    return NextResponse.json({ success: true, mrn });
  } catch (error) {
    console.error('Fetch single MRN error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req, { params }) {
  try {
    await connectToDatabase();
    const { id } = params;
    const body = await req.json();
    const { role, userDept, items, generalRemarks, shift } = body;
    const mrn = await findMRNByIdOrNo(id);
    if (!mrn) return NextResponse.json({ success: false, error: 'MRN not found' }, { status: 404 });
    if (mrn.isLocked || mrn.status === 'ISSUED') {
      if (role !== 'admin') return NextResponse.json({ success: false, error: 'This MRN is already issued and locked. Only Admin can modify it.' }, { status: 403 });
    }
    if (mrn.status === 'REJECTED' && role !== 'admin') {
      return NextResponse.json({ success: false, error: 'This MRN has been rejected and cannot be modified.' }, { status: 403 });
    }
    if (mrn.supervisorApproval?.approved && role !== 'admin') {
      return NextResponse.json({ success: false, error: 'This MRN is already approved by Department Head. It cannot be modified.' }, { status: 403 });
    }
    if (role !== 'admin' && role !== 'department' && role !== 'supervisor') {
      return NextResponse.json({ success: false, error: 'Unauthorized to modify this MRN.' }, { status: 403 });
    }
    if (role === 'department' && userDept && mrn.department && userDept.toLowerCase().trim() !== mrn.department.toLowerCase().trim()) {
      return NextResponse.json({ success: false, error: 'You can only edit MRNs belonging to your own department.' }, { status: 403 });
    }
    if (shift) mrn.shift = shift;
    if (generalRemarks !== undefined) mrn.generalRemarks = generalRemarks;
    if (items && Array.isArray(items)) {
      const validItems = items.filter((it) => it.description && it.description.trim() !== '');
      if (validItems.length === 0) {
        return NextResponse.json({ success: false, error: 'At least one item with a description is required.' }, { status: 400 });
      }
      mrn.items = validItems.map((it, idx) => ({
        itemNo: idx + 1,
        itemCode: it.itemCode !== undefined ? String(it.itemCode).trim() : (mrn.items[idx]?.itemCode || ''),
        description: it.description.trim(),
        requestQty: Number(it.requestQty) || 0,
        unit: it.unit ? String(it.unit).trim() : 'Nos',
        issueQty: Number(it.issueQty) || 0,
        remarks: it.remarks ? String(it.remarks).trim() : '',
        isIssued: it.isIssued !== undefined ? Boolean(it.isIssued) : Number(it.issueQty) > 0,
        sapEntered: it.sapEntered !== undefined ? Boolean(it.sapEntered) : Boolean(mrn.items[idx]?.sapEntered),
      }));
    }
    await mrn.save();
    return NextResponse.json({ success: true, message: 'MRN updated successfully', mrn });
  } catch (error) {
    console.error('Update MRN error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await connectToDatabase();
    const { id } = params;
    const { searchParams } = new URL(req.url);
    const role = searchParams.get('role');
    const userDept = searchParams.get('userDept');
    const mrn = await findMRNByIdOrNo(id);
    if (!mrn) return NextResponse.json({ success: false, error: 'MRN not found' }, { status: 404 });

    if (role !== 'admin') {
      if (mrn.isLocked || mrn.status === 'ISSUED') {
        return NextResponse.json({ success: false, error: 'Issued MRNs cannot be deleted. Admin authorization is required.' }, { status: 403 });
      }
      if (mrn.supervisorApproval?.approved) {
        return NextResponse.json({ success: false, error: 'Cannot delete: This MRN is already approved by Department Head and sent to Management.' }, { status: 403 });
      }
      if (role !== 'department' && role !== 'supervisor') {
        return NextResponse.json({ success: false, error: 'Unauthorized to delete this MRN.' }, { status: 403 });
      }
      if (role === 'department' && userDept && mrn.department && userDept.toLowerCase().trim() !== mrn.department.toLowerCase().trim()) {
        return NextResponse.json({ success: false, error: 'You can only delete MRNs belonging to your own department.' }, { status: 403 });
      }
    }

    await MRN.findByIdAndDelete(mrn._id);
    return NextResponse.json({ success: true, message: `MRN ${mrn.mrnNo} deleted successfully` });
  } catch (error) {
    console.error('Delete MRN error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
