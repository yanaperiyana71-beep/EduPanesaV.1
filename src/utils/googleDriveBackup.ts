/**
 * Google Drive v3 API client helpers for EDU SMART database backups.
 * Uses in-memory OAuth access tokens obtained via Firebase GoogleAuthProvider.
 */

export interface DriveBackupFile {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

const BACKUP_FILE_PREFIX = 'Cadangan_Database_EDUSMART_';

export async function uploadBackupJsonToDrive(
  accessToken: string,
  fileName: string,
  payload: unknown
): Promise<DriveBackupFile> {
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: 'Cadangan database EDU SMART & EduMerdeka (JSON)',
  };

  const boundary = `edusmart_boundary_${Date.now()}`;
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json\r\n\r\n' +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gagal mengunggah ke Google Drive (${response.status}): ${errText || response.statusText}`
    );
  }

  return (await response.json()) as DriveBackupFile;
}

export async function listBackupJsonFromDrive(
  accessToken: string
): Promise<DriveBackupFile[]> {
  const q = encodeURIComponent(
    `trashed = false and mimeType = 'application/json' and (name contains '${BACKUP_FILE_PREFIX}' or name contains 'Cadangan_')`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=files(id,name,size,modifiedTime,webViewLink)`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gagal memuat daftar cadangan Google Drive (${response.status}): ${errText || response.statusText}`
    );
  }

  const data = (await response.json()) as { files?: DriveBackupFile[] };
  return data.files || [];
}

export async function downloadBackupJsonFromDrive(
  accessToken: string,
  fileId: string
): Promise<unknown> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gagal mengunduh file dari Google Drive (${response.status}): ${errText || response.statusText}`
    );
  }

  return await response.json();
}

export async function deleteBackupFileFromDrive(
  accessToken: string,
  fileId: string
): Promise<void> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok && response.status !== 204) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gagal menghapus file di Google Drive (${response.status}): ${errText || response.statusText}`
    );
  }
}
