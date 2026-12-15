import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import Setting from '@/models/Setting';

export const dynamic = 'force-dynamic';

const DHAMMIKA_ACCESS_KEY = 'dhammika_niranjan_access';

export async function getDhammikaNiranjanAccess() {
  try {
    await connectToDatabase();
    const doc = await Setting.findOne({ key: DHAMMIKA_ACCESS_KEY }).lean();
    // Default true because Admin requested temporary Mr. Niranjan access enabled now
    return doc ? Boolean(doc.value) : true;
  } catch (err) {
    console.error('Error reading dhammika_niranjan_access setting:', err);
    return true;
  }
}

export async function GET() {
  try {
    const dhammikaNiranjanAccess = await getDhammikaNiranjanAccess();
    return NextResponse.json({ success: true, dhammikaNiranjanAccess });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { role, dhammikaNiranjanAccess, updatedBy } = body;

    if (role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Only Admin can change access settings.' },
        { status: 403 }
      );
    }

    const nextVal = Boolean(dhammikaNiranjanAccess);
    await Setting.findOneAndUpdate(
      { key: DHAMMIKA_ACCESS_KEY },
      { $set: { value: nextVal, updatedBy: updatedBy || 'System Admin' } },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      dhammikaNiranjanAccess: nextVal,
      message: nextVal
        ? 'Mr. Dhammika granted temporary Mr. Niranjan (Management Review) access.'
        : 'Mr. Dhammika reverted to Department Head access only.',
    });
  } catch (error) {
    console.error('Update setting error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
