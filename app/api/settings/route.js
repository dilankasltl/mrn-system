import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import Setting from '@/models/Setting';

export const dynamic = 'force-dynamic';

const DHAMMIKA_ACCESS_KEY = 'dhammika_niranjan_access';
const DHAMMIKA_DEPT_HEAD_KEY = 'dhammika_dept_head_access';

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

export async function getDhammikaDeptHeadAccess() {
  try {
    await connectToDatabase();
    const doc = await Setting.findOne({ key: DHAMMIKA_DEPT_HEAD_KEY }).lean();
    // Default true so Mr. Dhammika's Department Head approval is active by default
    return doc ? Boolean(doc.value) : true;
  } catch (err) {
    console.error('Error reading dhammika_dept_head_access setting:', err);
    return true;
  }
}

export async function GET() {
  try {
    const [dhammikaNiranjanAccess, dhammikaDeptHeadAccess] = await Promise.all([
      getDhammikaNiranjanAccess(),
      getDhammikaDeptHeadAccess(),
    ]);
    return NextResponse.json({
      success: true,
      dhammikaNiranjanAccess,
      dhammikaDeptHeadAccess,
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { role, dhammikaNiranjanAccess, dhammikaDeptHeadAccess, updatedBy } = body;

    if (role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Only Admin can change access settings.' },
        { status: 403 }
      );
    }

    const messages = [];

    if (dhammikaNiranjanAccess !== undefined) {
      const nextVal = Boolean(dhammikaNiranjanAccess);
      await Setting.findOneAndUpdate(
        { key: DHAMMIKA_ACCESS_KEY },
        { $set: { value: nextVal, updatedBy: updatedBy || 'System Admin' } },
        { upsert: true, new: true }
      );
      messages.push(
        nextVal
          ? 'Mr. Dhammika granted temporary Mr. Niranjan (Management Review) access.'
          : 'Mr. Dhammika temporary Mr. Niranjan access disabled.'
      );
    }

    if (dhammikaDeptHeadAccess !== undefined) {
      const nextDeptVal = Boolean(dhammikaDeptHeadAccess);
      await Setting.findOneAndUpdate(
        { key: DHAMMIKA_DEPT_HEAD_KEY },
        { $set: { value: nextDeptVal, updatedBy: updatedBy || 'System Admin' } },
        { upsert: true, new: true }
      );
      messages.push(
        nextDeptVal
          ? 'Mr. Dhammika Department Head WhatsApp alerts activated.'
          : 'Mr. Dhammika Department Head WhatsApp alerts deactivated (Portal login approval remains active).'
      );
    }

    const [currentNiranjan, currentDeptHead] = await Promise.all([
      getDhammikaNiranjanAccess(),
      getDhammikaDeptHeadAccess(),
    ]);

    return NextResponse.json({
      success: true,
      dhammikaNiranjanAccess: currentNiranjan,
      dhammikaDeptHeadAccess: currentDeptHead,
      message: messages.join(' ') || 'Settings updated.',
    });
  } catch (error) {
    console.error('Update setting error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
