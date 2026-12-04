/**
 * GBblitz - Configuration & Data Endpoints
 * Pulls live video submissions from Google Sheets (targeting the "TabletFeed" tab).
 *
 * Column mapping (Tab "TabletFeed"):
 * - Column A (row[0]): Title
 * - Column B (row[1]): Video Link (Google Drive)
 * - Column C (row[2]): Designation / Category ("Sentiment" or "Teach-back")
 * - Column D (row[3]): Device
 * - Column E (row[4]): Status (strictly "Approved" or "Highlight" / "Highlighted")
 */
export const GOOGLE_SHEET_ID = '1-tUxNTmDerBRmzS7xbG6fiHMn1Ix5e2G4cI_dGFY3RA';
export const GOOGLE_SHEET_TABS = ['TabletFeed'];
export const GOOGLE_SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(GOOGLE_SHEET_TABS[0])}`;

export function getTabCsvUrl(sheetId, tabName) {
  return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
}

