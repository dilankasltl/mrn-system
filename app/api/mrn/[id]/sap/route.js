import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import MRN from '@/models/MRN';
import mongoose from 'mongoose';

export async function PATCH(req, { params }) {
  try {
    await connectToDatabase();
    const { id } = params;
    const body = await req.json();
    const { role, itemId, itemNo, sapEntered } = body;

    if (role !== 'stores' && role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Only Stores or Admin can update SAP status.' },
        { status: 403 }
      );
    }

    const cleanId = decodeURIComponent(id || '').trim();
    let mrn = null;
    if (mongoose.Types.ObjectId.isValid(cleanId)) {
      mrn = await MRN.findById(cleanId);
    }
    if (!mrn) {
      mrn = await MRN.findOne({ mrnNo: { $regex: new RegExp(`^${cleanId}$`, 'i') } });
    }

    if (!mrn) {
      return NextResponse.json({ success: false, error: 'MRN not found' }, { status: 404 });
    }

    const targetItem = mrn.items.find(
      (it) =>
        (itemId && it._id && it._id.toString() === String(itemId)) ||
        (itemNo !== undefined && it.itemNo === Number(itemNo))
    );

    if (!targetItem) {
      return NextResponse.json({ success: false, error: 'Item not found in MRN' }, { status: 404 });
    }

    targetItem.sapEntered = Boolean(sapEntered);
    await mrn.save();

    return NextResponse.json({ success: true, mrn });
  } catch (error) {
    console.error('SAP tick update error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
