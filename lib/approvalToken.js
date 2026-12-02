import crypto from 'crypto';

const SECRET =
  process.env.QUICK_APPROVE_SECRET ||
  process.env.MONGODB_URI ||
  'sundaram-mrn-quick-approve-secret-2026';

export function generateApprovalToken(mrnNo, role) {
  const payload = `${String(mrnNo || '').trim().toUpperCase()}:${String(role || '').trim().toLowerCase()}`;
  return crypto.createHmac('sha256', SECRET).update(payload).digest('hex').slice(0, 24);
}

export function verifyApprovalToken(mrnNo, role, token) {
  if (!mrnNo || !role || !token) return false;
  const expected = generateApprovalToken(mrnNo, role);
  const actual = String(token).trim();
  if (expected.length !== actual.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
  } catch {
    return false;
  }
}
