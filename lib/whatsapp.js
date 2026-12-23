import { generateApprovalToken } from '@/lib/approvalToken';

const DEFAULT_API_URL = 'https://7107.api.greenapi.com';
const DEFAULT_INSTANCE_ID = '710722820078';
const DEFAULT_API_TOKEN = 'f30aaf298ce748678c7faddf6217ba92ef32f6b9634549d49e';
const PORTAL_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://mrn-system.vercel.app';

export function getWhatsAppConfig() {
  return {
    apiUrl: (process.env.GREENAPI_URL || DEFAULT_API_URL).replace(/\/+$/, ''),
    idInstance: process.env.GREENAPI_INSTANCE_ID || DEFAULT_INSTANCE_ID,
    apiToken: process.env.GREENAPI_TOKEN || DEFAULT_API_TOKEN,
    senderPhone: '+94716295330',
    dhammikaPhone: process.env.DHAMMIKA_WHATSAPP || '+94777107866',
    niranjanPhone: process.env.NIRANJAN_WHATSAPP || '+94777726392',
    vinodPhone: process.env.VINOD_WHATSAPP || '+919003874004',
  };
}

export async function getWhatsAppState() {
  const { apiUrl, idInstance, apiToken } = getWhatsAppConfig();
  const res = await fetch(`${apiUrl}/waInstance${idInstance}/getStateInstance/${apiToken}`, {
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Failed to get WhatsApp state (${res.status})`);
  }
  return data.stateInstance || 'unknown';
}

export async function getWhatsAppQR() {
  const { apiUrl, idInstance, apiToken } = getWhatsAppConfig();
  const res = await fetch(`${apiUrl}/waInstance${idInstance}/qr/${apiToken}`, {
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Failed to get WhatsApp QR (${res.status})`);
  }
  return {
    type: data.type,
    qrBase64: data.type === 'qrCode' && data.message ? `data:image/png;base64,${data.message}` : null,
    rawMessage: data.message,
  };
}

export async function logoutWhatsApp() {
  const { apiUrl, idInstance, apiToken } = getWhatsAppConfig();
  const res = await fetch(`${apiUrl}/waInstance${idInstance}/logout/${apiToken}`, {
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Failed to logout WhatsApp (${res.status})`);
  }
  return data;
}

function formatPhoneToChatId(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return `${digits}@c.us`;
}

async function sendGreenApiMessage({ toPhone, message }) {
  const { apiUrl, idInstance, apiToken } = getWhatsAppConfig();

  const endpoint = `${apiUrl}/waInstance${idInstance}/sendMessage/${apiToken}`;
  const chatId = formatPhoneToChatId(toPhone);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId,
      message,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`GreenAPI error (${res.status}): ${JSON.stringify(data)}`);
  }
  return { ...data, chatId, idMessage: data?.idMessage || '' };
}

export async function editWhatsAppMessage({ chatId, idMessage, message }) {
  if (!chatId || !idMessage || !message) return { success: false, skipped: true };
  const { apiUrl, idInstance, apiToken } = getWhatsAppConfig();
  const endpoint = `${apiUrl}/waInstance${idInstance}/editMessage/${apiToken}`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          idMessage,
          message,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(`GreenAPI editMessage error (${res.status}): ${JSON.stringify(data)}`);
      }
      return { success: true };
    } catch (error) {
      console.error(`Attempt ${attempt} failed to edit WhatsApp message ${idMessage} (${chatId}):`, error.message);
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 600));
      } else {
        return { success: false, error: error.message };
      }
    }
  }
  return { success: false };
}

const DELETED_PLACEHOLDER_TEXT = '🚫 _This message was deleted_';

export async function deleteWhatsAppMessage({ chatId, idMessage }) {
  if (!chatId || !idMessage) return { success: false, skipped: true };
  try {
    const { apiUrl, idInstance, apiToken } = getWhatsAppConfig();
    const endpoint = `${apiUrl}/waInstance${idInstance}/deleteMessage/${apiToken}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId,
        idMessage,
        onlySenderDelete: false,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      // Fallback: if GreenAPI free-tier deleteMessage quota (100/mo) is exceeded,
      // overwrite the message content with a clean deleted placeholder via editMessage (works within 15 mins of sending)
      if (res.status === 466) {
        const editRes = await editWhatsAppMessage({
          chatId,
          idMessage,
          message: DELETED_PLACEHOLDER_TEXT,
        });
        if (editRes.success) {
          return { success: true, editedFallback: true };
        }
      }
      throw new Error(`GreenAPI deleteMessage error (${res.status}): ${JSON.stringify(data)}`);
    }
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete WhatsApp message ${idMessage} (${chatId}):`, error.message);
    return { success: false, error: error.message };
  }
}

export function recordWhatsAppMessage(mrn, role, sendRes) {
  if (!mrn || !sendRes?.success || !sendRes?.idMessage || !sendRes?.chatId) return;
  if (!Array.isArray(mrn.whatsappMessages)) mrn.whatsappMessages = [];
  mrn.whatsappMessages.push({
    role,
    chatId: sendRes.chatId,
    idMessage: sendRes.idMessage,
    sentAt: new Date(),
  });
}

export async function deleteMRNWhatsAppMessages(mrn, roles = null) {
  if (!mrn || !Array.isArray(mrn.whatsappMessages) || mrn.whatsappMessages.length === 0) {
    return;
  }
  const roleSet = Array.isArray(roles) ? new Set(roles) : null;
  const toClose = [];
  const remaining = [];

  for (const entry of mrn.whatsappMessages) {
    if (!roleSet || roleSet.has(entry.role)) {
      toClose.push(entry);
    } else {
      remaining.push(entry);
    }
  }

  if (toClose.length === 0) return;

  // Process sequentially with a short delay so GreenAPI does not drop concurrent editMessage calls
  for (let i = 0; i < toClose.length; i++) {
    const entry = toClose[i];
    if (entry.role === 'vinod') {
      // Reserve deleteMessage quota exclusively for Mr. Vinod; falls back to editMessage when quota is exceeded
      await deleteWhatsAppMessage({ chatId: entry.chatId, idMessage: entry.idMessage });
    } else {
      // For Mr. Dhammika & Mr. Niranjan: always use editMessage (does not consume deleteMessage quota)
      await editWhatsAppMessage({
        chatId: entry.chatId,
        idMessage: entry.idMessage,
        message: DELETED_PLACEHOLDER_TEXT,
      });
    }
    if (i < toClose.length - 1) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  mrn.whatsappMessages = remaining;
}

function formatItemsList(items = []) {
  if (!items || items.length === 0) return '• No items listed';
  return items
    .map((it, idx) => {
      const code = it.itemCode ? ` [${it.itemCode}]` : '';
      const qty = `${it.requestQty ?? 0} ${it.unit || 'NOS'}`;
      return `${idx + 1}. ${it.description}${code} — *${qty}*`;
    })
    .join('\n');
}

// 0. Sent to Mr. Dhammika (+94777107866) when a New MRN is raised for his departments
export async function sendDhammikaNewMRNWhatsApp({ mrn }) {
  try {
    const recipient = process.env.DHAMMIKA_WHATSAPP || '94777107866';
    const itemsText = formatItemsList(mrn.items);
    const token = generateApprovalToken(mrn.mrnNo, 'supervisor');
    const quickApproveUrl = `${PORTAL_BASE_URL}/quick-approve?mrn=${encodeURIComponent(mrn.mrnNo)}&role=supervisor&token=${token}`;

    const message = [
      '*Sundaram Lanka Tyres LTD. — MRN Portal*',
      '📝 *New MRN Pending Your Department Head Approval*',
      '',
      `*MRN No:* \`${mrn.mrnNo}\``,
      `*Department:* ${mrn.department}`,
      `*Requested By:* ${mrn.requestedBy || '-'}`,
      '',
      '*Requested Items:*',
      itemsText,
      '',
      '✅ *One-Click Approve (No Login Needed):*',
      quickApproveUrl,
      '',
      `👉 *Full Portal:* ${PORTAL_BASE_URL}/`,
    ].join('\n');

    const result = await sendGreenApiMessage({ toPhone: recipient, message });
    console.log(`WhatsApp sent to Mr. Dhammika (${recipient}) for MRN ${mrn.mrnNo}:`, result?.idMessage);
    return { success: true, idMessage: result?.idMessage, chatId: result?.chatId, result };
  } catch (error) {
    console.error('Failed to send WhatsApp to Mr. Dhammika:', error);
    return { success: false, error: error.message };
  }
}

// 1. Sent to Mr. Niranjan (+94777726392) when Supervisor Approves
export async function sendSupervisorApprovalWhatsApp({ mrn, supervisorName }) {
  try {
    const recipient = process.env.NIRANJAN_WHATSAPP || '94777726392';
    const itemsText = formatItemsList(mrn.items);
    const token = generateApprovalToken(mrn.mrnNo, 'niranjan');
    const quickApproveUrl = `${PORTAL_BASE_URL}/quick-approve?mrn=${encodeURIComponent(mrn.mrnNo)}&role=niranjan&token=${token}`;

    const message = [
      '*Sundaram Lanka Tyres LTD. — MRN Portal*',
      '🔔 *New MRN Pending Your Approval*',
      '',
      `*MRN No:* \`${mrn.mrnNo}\``,
      `*Department:* ${mrn.department}`,
      `*Requested By:* ${mrn.requestedBy || '-'}`,
      `*Dept. Head Approved By:* ${supervisorName || 'Department Head'}`,
      '',
      '*Requested Items:*',
      itemsText,
      '',
      '✅ *One-Click Approve (No Login Needed):*',
      quickApproveUrl,
      '',
      `👉 *Full Portal:* ${PORTAL_BASE_URL}/`,
    ].join('\n');

    const result = await sendGreenApiMessage({ toPhone: recipient, message });
    console.log(`WhatsApp sent to Mr. Niranjan (${recipient}) for MRN ${mrn.mrnNo}:`, result?.idMessage);
    return { success: true, idMessage: result?.idMessage, chatId: result?.chatId, result };
  } catch (error) {
    console.error('Failed to send WhatsApp to Mr. Niranjan:', error);
    return { success: false, error: error.message };
  }
}

// 1b. Sent to Mr. Dhammika (+94777107866) when Supervisor Approves (Temporary Mr. Niranjan Access)
export async function sendDhammikaPlantReviewWhatsApp({ mrn, supervisorName }) {
  try {
    const recipient = process.env.DHAMMIKA_WHATSAPP || '94777107866';
    const itemsText = formatItemsList(mrn.items);
    const token = generateApprovalToken(mrn.mrnNo, 'niranjan_dhammika');
    const quickApproveUrl = `${PORTAL_BASE_URL}/quick-approve?mrn=${encodeURIComponent(mrn.mrnNo)}&role=niranjan_dhammika&token=${token}`;

    const message = [
      '*Sundaram Lanka Tyres LTD. — MRN Portal*',
      '🔔 *New MRN Pending Plant Approval*',
      '',
      `*MRN No:* \`${mrn.mrnNo}\``,
      `*Department:* ${mrn.department}`,
      `*Requested By:* ${mrn.requestedBy || '-'}`,
      `*Dept. Head Approved By:* ${supervisorName || 'Department Head'}`,
      '',
      '*Requested Items:*',
      itemsText,
      '',
      '✅ *One-Click Approve (No Login Needed):*',
      quickApproveUrl,
      '',
      `👉 *Full Portal:* ${PORTAL_BASE_URL}/`,
    ].join('\n');

    const result = await sendGreenApiMessage({ toPhone: recipient, message });
    console.log(`WhatsApp (Plant Review) sent to Mr. Dhammika (${recipient}) for MRN ${mrn.mrnNo}:`, result?.idMessage);
    return { success: true, idMessage: result?.idMessage, chatId: result?.chatId, result };
  } catch (error) {
    console.error('Failed to send Plant Review WhatsApp to Mr. Dhammika:', error);
    return { success: false, error: error.message };
  }
}

// 2. Sent to Mr. Vinod (+919003874004) when Mr. Niranjan Approves
export async function sendNiranjanApprovalWhatsApp({ mrn, approverName, comments }) {
  try {
    const recipient = process.env.VINOD_WHATSAPP || '919003874004';
    const itemsText = formatItemsList(mrn.items);
    const token = generateApprovalToken(mrn.mrnNo, 'vinod');
    const quickApproveUrl = `${PORTAL_BASE_URL}/quick-approve?mrn=${encodeURIComponent(mrn.mrnNo)}&role=vinod&token=${token}`;

    const lines = [
      '*Sundaram Lanka Tyres LTD. — MRN Portal*',
      '✅ *MRN Pending Your Final Approval*',
      '',
      `*MRN No:* \`${mrn.mrnNo}\``,
      `*Department:* ${mrn.department}`,
      `*Requested By:* ${mrn.requestedBy || '-'}`,
      `*Department Head:* ${mrn.supervisorApproval?.approvedBy || 'Department Head'}`,
      `*Management Review:* ${approverName || 'Mr. Niranjan'} (Approved ✓)`,
    ];

    if (comments && comments.trim()) {
      lines.push(`*Comments:* ${comments.trim()}`);
    }

    lines.push(
      '',
      '*Requested Items:*',
      itemsText,
      '',
      '✅ *One-Click Final Approve (No Login Needed):*',
      quickApproveUrl,
      '',
      `👉 *Final Authorization:* ${PORTAL_BASE_URL}/`
    );

    const result = await sendGreenApiMessage({ toPhone: recipient, message: lines.join('\n') });
    console.log(`WhatsApp sent to Mr. Vinod (${recipient}) for MRN ${mrn.mrnNo}:`, result?.idMessage);
    return { success: true, idMessage: result?.idMessage, chatId: result?.chatId, result };
  } catch (error) {
    console.error('Failed to send WhatsApp to Mr. Vinod:', error);
    return { success: false, error: error.message };
  }
}
