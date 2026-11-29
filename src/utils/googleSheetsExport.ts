/**
 * Google Sheets v4 API client helpers for EDU SMART grade rekap & ledger exporting.
 */

export interface GoogleSheetCreateResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
}

export async function exportScoresToGoogleSheet(
  accessToken: string,
  title: string,
  headers: string[],
  rows: (string | number)[][]
): Promise<GoogleSheetCreateResponse> {
  // 1. Create Spreadsheet
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title,
      },
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(
      `Gagal membuat Google Sheet (${createRes.status}): ${errText || createRes.statusText}`
    );
  }

  const sheetData = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
  };
  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl =
    sheetData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // 2. Append Values (Headers + Rows)
  const values = [headers, ...rows];
  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: 'Sheet1!A1',
        majorDimension: 'ROWS',
        values,
      }),
    }
  );

  if (!appendRes.ok) {
    const errText = await appendRes.text().catch(() => '');
    throw new Error(
      `Gagal menulis data ke Google Sheet (${appendRes.status}): ${errText || appendRes.statusText}`
    );
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    title,
  };
}
