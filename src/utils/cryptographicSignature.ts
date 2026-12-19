import { sha256 } from '../services/blockchain';

export interface DepartmentHeadPreset {
  key: string;
  departmentName: string;
  headName: string;
  headRole: string;
  headNip: string;
  certCode: string;
}

export const DEPARTMENT_HEAD_PRESETS: DepartmentHeadPreset[] = [
  {
    key: 'binamarga',
    departmentName: 'Dinas Bina Marga & Penataan Ruang',
    headName: 'Ir. H. Hendra Gunawan, M.T.',
    headRole: 'Kepala Dinas Bina Marga & Penataan Ruang',
    headNip: '19720514 199803 1 007',
    certCode: 'BMPR',
  },
  {
    key: 'dinsos',
    departmentName: 'Dinas Sosial & Pemberdayaan Masyarakat',
    headName: 'Dra. Hj. Siti Rahmawati, M.Si.',
    headRole: 'Kepala Dinas Sosial',
    headNip: '19751109 200003 2 005',
    certCode: 'DSOS',
  },
  {
    key: 'dinkes',
    departmentName: 'Dinas Kesehatan Daerah',
    headName: 'dr. H. Rahmat Hidayat, M.Kes.',
    headRole: 'Kepala Dinas Kesehatan',
    headNip: '19760322 200212 1 003',
    certCode: 'DKES',
  },
  {
    key: 'dpmptsp',
    departmentName: 'DPMPTSP (Perizinan & UMKM)',
    headName: 'H. Arif Wibowo, S.E., M.M.',
    headRole: 'Kepala DPMPTSP',
    headNip: '19780917 200312 1 009',
    certCode: 'PTSP',
  },
  {
    key: 'disdukcapil',
    departmentName: 'Dinas Kependudukan & Pencatatan Sipil',
    headName: 'Dr. Hj. Nurul Aini, S.Sos., M.AP.',
    headRole: 'Kepala Dinas Dukcapil',
    headNip: '19770403 200112 2 002',
    certCode: 'DKCP',
  },
  {
    key: 'inspektorat',
    departmentName: 'Inspektorat Daerah',
    headName: 'Drs. H. Ahmad Fauzi, M.Si., CGCAE',
    headRole: 'Inspektur Daerah',
    headNip: '19740812 199903 1 004',
    certCode: 'INSP',
  },
];

export interface CryptographicSignatureInput {
  documentChecksumHex: string;
  documentId: string;
  documentNumber: string;
  agencyName: string;
  departmentName: string;
  signerName: string;
  signerRole: string;
  signerNip: string;
  certCode?: string;
}

export interface CryptographicSignatureRecord {
  algorithm: 'ECDSA-P256-SHA256';
  certificateSerial: string;
  issuer: string;
  signerName: string;
  signerRole: string;
  signerNip: string;
  departmentName: string;
  signedAtIso: string;
  signedAtLabel: string;
  payloadCanonical: string;
  payloadHashHex: string;
  signatureBase64: string;
  publicKeySpkiBase64: string;
  publicKeyFingerprint: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function formatFingerprint(hex: string): string {
  return hex
    .slice(0, 32)
    .toUpperCase()
    .match(/.{1,4}/g)
    ?.join(':') || hex.slice(0, 24).toUpperCase();
}

/**
 * Generates a real ECDSA (P-256) key pair via Web Crypto API and cryptographically
 * signs the canonical digest of the official PDF report and department head identity.
 */
export async function signDocumentDigest(
  input: CryptographicSignatureInput
): Promise<CryptographicSignatureRecord> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Peramban tidak mendukung Web Crypto API untuk tanda tangan digital.');
  }

  const now = new Date();
  const signedAtIso = now.toISOString();
  const signedAtLabel = now.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const payloadObject = {
    alg: 'ECDSA-P256-SHA256',
    docId: input.documentId,
    docNo: input.documentNumber,
    docChecksum: input.documentChecksumHex,
    agency: input.agencyName,
    department: input.departmentName,
    signerName: input.signerName,
    signerRole: input.signerRole,
    signerNip: input.signerNip,
    signedAt: signedAtIso,
  };

  const payloadCanonical = JSON.stringify(payloadObject);
  const payloadBytes = new TextEncoder().encode(payloadCanonical);
  const payloadHashHex = await sha256(payloadCanonical);

  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: 'ECDSA',
      namedCurve: 'P-256',
    },
    true,
    ['sign', 'verify']
  );

  const signatureBuffer = await window.crypto.subtle.sign(
    {
      name: 'ECDSA',
      hash: { name: 'SHA-256' },
    },
    keyPair.privateKey,
    payloadBytes
  );

  const publicKeyBuffer = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const publicKeySpkiBase64 = arrayBufferToBase64(publicKeyBuffer);
  const signatureBase64 = arrayBufferToBase64(signatureBuffer);
  const publicKeyHexHash = await sha256(publicKeySpkiBase64);
  const publicKeyFingerprint = formatFingerprint(publicKeyHexHash);

  const deptCode = (input.certCode || 'OPD').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4);
  const year = now.getFullYear();
  const certificateSerial = `AGV-DS-${deptCode}-${year}-${publicKeyHexHash.slice(0, 8).toUpperCase()}`;

  return {
    algorithm: 'ECDSA-P256-SHA256',
    certificateSerial,
    issuer: 'AmanahGov Root CA · Simulasi Standar BSrE',
    signerName: input.signerName,
    signerRole: input.signerRole,
    signerNip: input.signerNip,
    departmentName: input.departmentName,
    signedAtIso,
    signedAtLabel,
    payloadCanonical,
    payloadHashHex,
    signatureBase64,
    publicKeySpkiBase64,
    publicKeyFingerprint,
  };
}

/**
 * Independently verifies the ECDSA P-256 digital signature using only the
 * exported SPKI public key and the canonical signed payload.
 */
export async function verifyCryptographicSignature(
  record: CryptographicSignatureRecord
): Promise<boolean> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return false;
  }

  try {
    const publicKey = await window.crypto.subtle.importKey(
      'spki',
      base64ToArrayBuffer(record.publicKeySpkiBase64),
      {
        name: 'ECDSA',
        namedCurve: 'P-256',
      },
      false,
      ['verify']
    );

    const dataBytes = new TextEncoder().encode(record.payloadCanonical);
    const sigBuffer = base64ToArrayBuffer(record.signatureBase64);

    return await window.crypto.subtle.verify(
      {
        name: 'ECDSA',
        hash: { name: 'SHA-256' },
      },
      publicKey,
      sigBuffer,
      dataBytes
    );
  } catch {
    return false;
  }
}

/**
 * Downloads the detached cryptographic signature proof bundle (.sig.json)
 * so external auditors or BPK/Inspektorat can re-verify the document hash & signature.
 */
export function downloadSignatureProofJson(
  record: CryptographicSignatureRecord,
  documentId: string,
  documentNumber: string,
  pdfFilename: string
): string {
  const filename = `${pdfFilename.replace(/\.pdf$/i, '')}.sig.json`;
  const bundle = {
    schema: 'amanahgov.cryptographic-signature.v1',
    documentId,
    documentNumber,
    pdfFilename,
    certificate: {
      serial: record.certificateSerial,
      issuer: record.issuer,
      algorithm: record.algorithm,
      signerName: record.signerName,
      signerRole: record.signerRole,
      signerNip: record.signerNip,
      departmentName: record.departmentName,
      signedAtIso: record.signedAtIso,
      publicKeyFingerprint: record.publicKeyFingerprint,
    },
    verificationMaterial: {
      payloadCanonical: record.payloadCanonical,
      payloadHashSha256: record.payloadHashHex,
      signatureBase64: record.signatureBase64,
      publicKeySpkiBase64: record.publicKeySpkiBase64,
    },
  };

  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
