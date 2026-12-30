/**
 * Google Apps Script — Performance Marketing Workshop Form Handler
 *
 * Deploy this as a Web App (Execute as: Me, Who has access: Anyone).
 * Endpoint URL will be like:
 *   https://script.google.com/macros/s/AKfyc.../exec
 *
 * Writes ONLY to the "Performance Marketing Workshop" tab. It never reads or
 * writes the Leads/Webinar tabs, regardless of the submitted source value.
 *
 * Expected POST body (JSON):
 * {
 *   fullName, whatsapp, email, currentProfession, platformsWorkedOn,
 *   experience, monthlyAdBudget, primaryGoal, goals,
 *   source,      // "performance-marketing-workshop"
 *   pageUrl,
 *   submittedAt,
 *   utmSource, utmMedium, utmCampaign, utmContent, utmTerm
 * }
 */

var SHEET_NAME = 'Performance Marketing Workshop';
var SPREADSHEET_ID = 'YOUR_GOOGLE_SHEET_ID_HERE'; // <-- Replace with the sheet ID

var COLUMNS = [
  { header: 'Timestamp', key: 'timestamp' },
  { header: 'Full Name', key: 'fullName' },
  { header: 'WhatsApp', key: 'whatsapp' },
  { header: 'Email', key: 'email' },
  { header: 'Current Profession', key: 'currentProfession' },
  { header: 'Platforms Worked On', key: 'platformsWorkedOn' },
  { header: 'Performance Marketing Experience', key: 'experience' },
  { header: 'Highest Monthly Ad Budget', key: 'monthlyAdBudget' },
  { header: 'Primary Goal', key: 'primaryGoal' },
  { header: 'Goals', key: 'goals' },
  { header: 'Page URL', key: 'pageUrl' },
  { header: 'UTM Source', key: 'utmSource' },
  { header: 'UTM Medium', key: 'utmMedium' },
  { header: 'UTM Campaign', key: 'utmCampaign' },
  { header: 'UTM Content', key: 'utmContent' },
  { header: 'UTM Term', key: 'utmTerm' }
];

function getSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || SPREADSHEET_ID;
  if (!id || id === 'YOUR_GOOGLE_SHEET_ID_HERE') {
    throw new Error('Set SPREADSHEET_ID in this script or in Script Properties.');
  }
  return SpreadsheetApp.openById(id);
}

function styleHeader_(sheet, columnCount) {
  var headerRange = sheet.getRange(1, 1, 1, columnCount);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#FF6A2B');
  headerRange.setFontColor('#FFFFFF');
}

function ensureSheetAndHeaders_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  var lastColumn = sheet.getLastColumn();
  var headers = lastColumn > 0
    ? sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
    : [];

  if (sheet.getLastRow() === 0 || headers.every(function (value) { return value === ''; })) {
    var initialHeaders = COLUMNS.map(function (column) { return column.header; });
    sheet.getRange(1, 1, 1, initialHeaders.length).setValues([initialHeaders]);
    styleHeader_(sheet, initialHeaders.length);
    return sheet;
  }

  var missing = COLUMNS.filter(function (column) {
    return headers.indexOf(column.header) === -1;
  });

  if (missing.length > 0) {
    var startColumn = headers.length + 1;
    var missingHeaders = missing.map(function (column) { return column.header; });
    sheet.getRange(1, startColumn, 1, missingHeaders.length).setValues([missingHeaders]);
    headers = headers.concat(missingHeaders);
    styleHeader_(sheet, headers.length);
  }

  return sheet;
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('No POST data received.');
    }

    var data = JSON.parse(e.postData.contents);
    var sheet = ensureSheetAndHeaders_();
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

    var valuesByKey = {
      fullName: data.fullName || data.name || '',
      whatsapp: data.whatsapp || data.phone || '',
      email: data.email || '',
      currentProfession: data.currentProfession || '',
      platformsWorkedOn: data.platformsWorkedOn || '',
      experience: data.experience || '',
      monthlyAdBudget: data.monthlyAdBudget || '',
      primaryGoal: data.primaryGoal || '',
      goals: data.goals || '',
      pageUrl: data.pageUrl || '',
      utmSource: data.utmSource || data.utm_source || '',
      utmMedium: data.utmMedium || data.utm_medium || '',
      utmCampaign: data.utmCampaign || data.utm_campaign || '',
      utmContent: data.utmContent || data.utm_content || '',
      utmTerm: data.utmTerm || data.utm_term || ''
    };

    var headerToKey = {};
    COLUMNS.forEach(function (column) {
      headerToKey[column.header] = column.key;
    });

    var row = headers.map(function (header) {
      if (header === 'Timestamp') {
        return Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy, hh:mm a');
      }
      var key = headerToKey[header];
      return key && valuesByKey[key] !== undefined ? valuesByKey[key] : '';
    });

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Optional: Test function — run from Apps Script editor to verify setup.
 */
function testDoPost() {
  var testData = {
    postData: {
      contents: JSON.stringify({
        fullName: 'Test User',
        whatsapp: '+919999900000',
        email: 'test@example.com',
        currentProfession: 'Freelancer',
        platformsWorkedOn: 'Both Platforms',
        experience: '1–3 years',
        monthlyAdBudget: '₹1L–₹5L',
        primaryGoal: 'Agency Growth',
        goals: 'Test submission for the Performance Marketing Workshop tab.',
        source: 'performance-marketing-workshop',
        pageUrl: 'https://teonox.com/performance-marketing-workshop?utm_source=test',
        submittedAt: new Date().toISOString(),
        utmSource: 'test',
        utmMedium: 'test',
        utmCampaign: 'test',
        utmContent: 'test',
        utmTerm: 'test'
      })
    }
  };

  var result = doPost(testData);
  Logger.log(result.getContent());
}
