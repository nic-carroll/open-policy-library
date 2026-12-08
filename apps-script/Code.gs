/* Open Policy Library: Optional Google Sheets Sync Backend
   Paste into Extensions > Apps Script inside any Google Sheet,
   then Deploy > New deployment > Web app. Copy the Web App URL
   into Institution Setup > Optional Google Sheets Sync URL. */

var DATA_TAB = 'Policy Library State';

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'loadState';
  if (action === 'loadState') {
    var loaded = loadState_();
    return jsonResponse_(loaded || { error: 'No saved state found yet.' });
  }
  return jsonResponse_({ ok: true, service: 'Open Policy Library Sync' });
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    if (payload && payload.action === 'saveState' && payload.state) {
      saveState_(JSON.stringify(payload.state), payload.stamp || Date.now());
      return jsonResponse_({ ok: true, savedAt: new Date().toISOString() });
    }
    return jsonResponse_({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function saveState_(json, stamp) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = dataTab_();
    var parts = json.match(/[\s\S]{1,40000}/g) || [''];
    var need = parts.length + 3;
    if (sheet.getMaxColumns() < need) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), need - sheet.getMaxColumns());
    }
    sheet.getRange(2, 1, 1, sheet.getMaxColumns()).clearContent();
    sheet.getRange(2, 1, 1, need).setNumberFormat('@');
    sheet.getRange(2, 1, 1, 3).setValues([['policy-library', String(stamp), new Date().toISOString()]]);
    sheet.getRange(2, 4, 1, parts.length).setValues([parts]);
  } finally {
    lock.releaseLock();
  }
}

function loadState_() {
  var sheet = dataTab_();
  if (sheet.getLastRow() < 2) return null;
  var values = sheet.getRange(2, 1, 1, sheet.getLastColumn()).getValues()[0];
  var json = values.slice(3).join('');
  if (!json) return null;
  return { stamp: Number(values[1]), json: json };
}

function dataTab_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(DATA_TAB) || ss.insertSheet(DATA_TAB);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['App', 'Stamp', 'Saved At', 'Data Chunks']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
