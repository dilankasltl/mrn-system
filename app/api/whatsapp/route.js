import { NextResponse } from 'next/server';
import {
  getWhatsAppConfig,
  getWhatsAppState,
  getWhatsAppQR,
  logoutWhatsApp,
} from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const includeQr = searchParams.get('qr') === '1';

    const config = getWhatsAppConfig();
    const state = await getWhatsAppState();

    let qr = null;
    if (state !== 'authorized' || includeQr) {
      try {
        qr = await getWhatsAppQR();
      } catch (qrErr) {
        console.error('WhatsApp QR fetch error:', qrErr);
      }
    }

    return NextResponse.json({
      success: true,
      state,
      isConnected: state === 'authorized',
      senderPhone: config.senderPhone,
      niranjanPhone: config.niranjanPhone,
      vinodPhone: config.vinodPhone,
      qr,
    });
  } catch (error) {
    console.error('WhatsApp status API error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to check WhatsApp status' },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === 'logout') {
      const result = await logoutWhatsApp();
      return NextResponse.json({ success: true, result });
    }
    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('WhatsApp POST API error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Action failed' },
      { status: 500 }
    );
  }
}
