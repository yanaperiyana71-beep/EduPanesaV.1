/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DriveFileType } from '../types';

const ALLOWED_DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);
const ALLOWED_VIDEO_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
  'drive.google.com',
]);

/**
 * Validates that an external URL uses safe https:// (or optional allowed hostnames)
 */
export function sanitizeExternalUrl(url: string, allowedHosts?: Set<string>): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (allowedHosts && !allowedHosts.has(parsed.hostname.toLowerCase())) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Validates image URLs (https:// or safe base64 PNG/JPEG/WEBP data URLs <= 120KB)
 */
export function sanitizeImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 120_000 ? trimmed : '';
  }

  return sanitizeExternalUrl(trimmed);
}

/**
 * Extracts Google Drive ID and generates a strictly allowlisted embeddable preview URL
 */
export function parseGoogleDriveUrl(url: string): {
  embedUrl: string;
  directUrl: string;
  fileId: string | null;
  detectedType: DriveFileType;
} {
  if (!url || typeof url !== 'string') {
    return {
      embedUrl: '',
      directUrl: '',
      fileId: null,
      detectedType: 'pdf',
    };
  }

  const trimmed = url.trim();

  // Direct Drive file ID
  if (/^[a-zA-Z0-9_-]{25,128}$/.test(trimmed)) {
    return {
      embedUrl: `https://drive.google.com/file/d/${trimmed}/preview`,
      directUrl: `https://drive.google.com/file/d/${trimmed}/view?usp=sharing`,
      fileId: trimmed,
      detectedType: 'pdf',
    };
  }

  const safeUrl = sanitizeExternalUrl(trimmed, ALLOWED_DRIVE_HOSTS);
  if (!safeUrl) {
    return {
      embedUrl: '',
      directUrl: '',
      fileId: null,
      detectedType: 'pdf',
    };
  }

  // Pattern 1: Google Presentation / Slides
  const slidesMatch = safeUrl.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]{8,128})/);
  if (slidesMatch && slidesMatch[1]) {
    const fileId = slidesMatch[1];
    return {
      embedUrl: `https://docs.google.com/presentation/d/${fileId}/embed?start=false&loop=false&delayms=3000`,
      directUrl: `https://docs.google.com/presentation/d/${fileId}/edit?usp=sharing`,
      fileId,
      detectedType: 'slide',
    };
  }

  // Pattern 2: Google Documents
  const docsMatch = safeUrl.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]{8,128})/);
  if (docsMatch && docsMatch[1]) {
    const fileId = docsMatch[1];
    return {
      embedUrl: `https://docs.google.com/document/d/${fileId}/preview`,
      directUrl: `https://docs.google.com/document/d/${fileId}/edit?usp=sharing`,
      fileId,
      detectedType: 'doc',
    };
  }

  // Pattern 3: Google Spreadsheets
  const sheetsMatch = safeUrl.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{8,128})/);
  if (sheetsMatch && sheetsMatch[1]) {
    const fileId = sheetsMatch[1];
    return {
      embedUrl: `https://docs.google.com/spreadsheets/d/${fileId}/preview`,
      directUrl: `https://docs.google.com/spreadsheets/d/${fileId}/edit?usp=sharing`,
      fileId,
      detectedType: 'sheet',
    };
  }

  // Pattern 4: Google Drive Folder
  const folderMatch = safeUrl.match(
    /drive\.google\.com\/drive\/(?:folders|u\/\d+\/folders)\/([a-zA-Z0-9_-]{8,128})/
  );
  if (folderMatch && folderMatch[1]) {
    const fileId = folderMatch[1];
    return {
      embedUrl: `https://drive.google.com/embeddedfolderview?id=${fileId}#grid`,
      directUrl: `https://drive.google.com/drive/folders/${fileId}`,
      fileId,
      detectedType: 'folder',
    };
  }

  // Pattern 5: Google Drive File / PDF / Video
  const fileMatch = safeUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{8,128})/);
  if (fileMatch && fileMatch[1]) {
    const fileId = fileMatch[1];
    return {
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      directUrl: `https://drive.google.com/file/d/${fileId}/view?usp=sharing`,
      fileId,
      detectedType: 'pdf',
    };
  }

  return {
    embedUrl: '',
    directUrl: safeUrl,
    fileId: null,
    detectedType: 'pdf',
  };
}

/**
 * Parses YouTube or Drive video URL into strictly allowlisted https nocookie embed URL
 */
export function parseYouTubeUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const safeUrl = sanitizeExternalUrl(url, ALLOWED_VIDEO_HOSTS);
  if (!safeUrl) return '';

  const watchMatch = safeUrl.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (watchMatch && watchMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${watchMatch[1]}?rel=0&modestbranding=1`;
  }

  const nocookieMatch = safeUrl.match(/youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/);
  if (nocookieMatch && nocookieMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${nocookieMatch[1]}?rel=0&modestbranding=1`;
  }

  const driveMatch = safeUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{8,128})/);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }

  return '';
}

/**
 * Returns icon label and color styling for Drive file type
 */
export function getDriveTypeInfo(type: DriveFileType): {
  label: string;
  badgeColor: string;
} {
  switch (type) {
    case 'slide':
      return { label: 'Google Slide', badgeColor: 'text-amber-700 bg-amber-50 border-amber-200' };
    case 'doc':
      return { label: 'Google Doc', badgeColor: 'text-blue-700 bg-blue-50 border-blue-200' };
    case 'sheet':
      return { label: 'Google Sheet', badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    case 'folder':
      return { label: 'Drive Folder', badgeColor: 'text-slate-700 bg-slate-100 border-slate-300' };
    case 'video':
      return { label: 'Video Drive', badgeColor: 'text-rose-700 bg-rose-50 border-rose-200' };
    case 'pdf':
    default:
      return { label: 'Modul PDF', badgeColor: 'text-red-700 bg-red-50 border-red-200' };
  }
}
