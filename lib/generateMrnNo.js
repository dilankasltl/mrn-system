import MRN from '@/models/MRN';
import Department from '@/models/Department';

const SHORT_CODE_MAP = {
  PROD: 'PRD',
  PLAN: 'PLN',
  PROC: 'PRC',
  SFTA: 'SFA',
  SFTB: 'SFB',
  SFTC: 'SFC',
  MOULD: 'MLD',
  ENGSTR: 'EGS',
};

const NAME_TO_SHORT_CODE = {
  'finance & accounting': 'FIN',
  'hrd & admin': 'HRD',
  'it': 'IT',
  'quality assurance': 'QA',
  'production': 'PRD',
  'planning': 'PLN',
  'laboratory': 'LAB',
  'engineering': 'ENG',
  'engineering stores': 'EGS',
  'finished goods store': 'FGS',
  'procurement': 'PRC',
  'raw material store': 'RMS',
  'shift a': 'SFA',
  'shift b': 'SFB',
  'shift c': 'SFC',
  'edc': 'EDC',
  'mould': 'MLD',
  'logistic': 'LOG',
};

function deriveThreeLetterCode(name, rawCode) {
  const nameKey = String(name || '').trim().toLowerCase();
  if (NAME_TO_SHORT_CODE[nameKey]) {
    return NAME_TO_SHORT_CODE[nameKey];
  }

  const cleanRaw = String(rawCode || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (cleanRaw && SHORT_CODE_MAP[cleanRaw]) {
    return SHORT_CODE_MAP[cleanRaw];
  }
  if (cleanRaw && cleanRaw.length <= 3) {
    return cleanRaw;
  }
  if (cleanRaw.length > 3) {
    // Take first letter + next 2 consonants/letters for readability
    return cleanRaw.substring(0, 3);
  }

  // Fallback: derive from department name words (letters only, max 3)
  const words = String(name || '')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).substring(0, 3);
  }
  if (words.length === 2) {
    return (words[0].substring(0, 2) + words[1][0]).substring(0, 3);
  }
  if (words.length === 1) {
    return words[0].substring(0, 3);
  }
  return 'GEN';
}

async function resolveUniqueDeptCode(department) {
  const allDepts = await Department.find({}).select('name code').lean();
  const target = allDepts.find((d) => d.name === department);
  const baseCode = deriveThreeLetterCode(department, target?.code);

  // Collect codes used by OTHER departments to guarantee uniqueness
  const usedByOthers = new Set();
  for (const d of allDepts) {
    if (d.name === department) continue;
    usedByOthers.add(deriveThreeLetterCode(d.name, d.code));
  }

  if (!usedByOthers.has(baseCode)) {
    return baseCode;
  }

  // Collision fallback: swap last letter (A..Z) keeping max 3 English letters
  const prefix2 = baseCode.substring(0, 2).padEnd(2, 'X');
  for (let c = 65; c <= 90; c++) {
    const candidate = prefix2 + String.fromCharCode(c);
    if (!usedByOthers.has(candidate)) {
      return candidate;
    }
  }
  return baseCode;
}

/**
 * Generates MRN numbers with unique max 3-letter department code + YYMMDD + 2-digit sequential:
 * Example: PRD26120901, SFC26120901, IT26120901, ENG26120902
 */
export async function generateUniqueMRNNo(department) {
  const deptCode = await resolveUniqueDeptCode(department);

  // Date string: YYMMDD in Sri Lanka time (Asia/Colombo)
  const slNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Colombo' }));
  const yy = String(slNow.getFullYear()).slice(-2);
  const mm = String(slNow.getMonth() + 1).padStart(2, '0');
  const dd = String(slNow.getDate()).padStart(2, '0');
  const dateStr = `${yy}${mm}${dd}`;

  const prefix = `${deptCode}${dateStr}`;

  // Find max sequence for this prefix
  const prefixRegex = new RegExp(`^${prefix}(\\d+)$`);
  const existingMRNs = await MRN
    .find({ mrnNo: prefixRegex })
    .select('mrnNo')
    .lean();

  let maxSeq = 0;
  if (existingMRNs && existingMRNs.length > 0) {
    for (const doc of existingMRNs) {
      const match = (doc.mrnNo || '').match(prefixRegex);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = prefix + String(nextSeq).padStart(2, '0');

  // Ensure candidate does not collide
  while (await MRN.exists({ mrnNo: candidate })) {
    nextSeq++;
    candidate = prefix + String(nextSeq).padStart(2, '0');
  }

  return candidate;
}
