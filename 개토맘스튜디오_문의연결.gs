// 개토맘스튜디오 문의 접수 전용 Google Apps Script
const UPLOAD_FOLDER_ID = '1RsC6BEg93KOILS-fbQpRHG9jxbT5gRPu';
const NOTIFY_EMAIL = 'kmforce71@gmail.com';
const SITE_ORIGIN = 'https://gaetomom-studio.windygourd16.chatgpt.site';
const MAX_FILE_BYTES = 2 * 1024 * 1024;

// 편집기에서 최초 1회 실행합니다. 이미 만든 시트를 재사용합니다.
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SHEET_ID')) return;
  DriveApp.getFolderById(UPLOAD_FOLDER_ID).getName();
  const book = SpreadsheetApp.create('개토맘스튜디오 홈페이지 문의');
  const sheet = book.getSheets()[0];
  sheet.setName('문의 접수');
  sheet.appendRow(['접수 시각', '문의 유형', '이름', '연락처', '이메일', '내용', '첨부파일', '접수 번호', '알림 상태']);
  sheet.setFrozenRows(1);
  props.setProperty('SHEET_ID', book.getId());
  Logger.log('문의 시트: ' + book.getUrl());
}

function safeCell(value) {
  const text = String(value || '');
  return /^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

function reply(data) {
  const payload = JSON.stringify(data).replace(/</g, '\\u003c');
  const origin = JSON.stringify(SITE_ORIGIN);
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><p>처리가 완료되었습니다. 이 창을 닫으셔도 됩니다.</p><script>window.top.postMessage(' + payload + ',' + origin + ');<\/script>').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  let id = '';
  try {
    const p = e.parameter || {};
    id = String(p.requestId || '');
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(id)) throw new Error('요청 번호가 올바르지 않습니다.');
    const type = String(p.type || '');
    const name = String(p.name || '').trim();
    const phone = String(p.phone || '').trim();
    const email = String(p.email || '').trim();
    const message = String(p.message || '').trim();
    if (!['상담', '협업', '의견 및 요청'].includes(type) || !name || name.length > 100 || !phone || phone.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !message || message.length > 5000 || p.consent !== 'yes') throw new Error('입력 내용을 확인해 주세요.');
    const bookId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    if (!bookId) throw new Error('접수 설정이 완료되지 않았습니다.');
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const sheet = SpreadsheetApp.openById(bookId).getSheetByName('문의 접수');
      const last = sheet.getLastRow();
      if (last > 1 && sheet.getRange(2, 8, last - 1, 1).getValues().some(row => row[0] === id)) return reply({requestId:id, ok:true});
      let fileUrl = '';
      if (p.fileData) {
        const encoded = String(p.fileData);
        if (encoded.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) throw new Error('첨부파일은 2MB 이하여야 합니다.');
        const bytes = Utilities.base64Decode(encoded);
        if (bytes.length > MAX_FILE_BYTES) throw new Error('첨부파일은 2MB 이하여야 합니다.');
        const originalName = String(p.fileName || 'attachment').replace(/[\\/\r\n]/g, '_').slice(0, 120);
        const blob = Utilities.newBlob(bytes, 'application/octet-stream', id + '_' + originalName);
        fileUrl = DriveApp.getFolderById(UPLOAD_FOLDER_ID).createFile(blob).getUrl();
      }
      sheet.appendRow([new Date(), type, safeCell(name), safeCell(phone), safeCell(email), safeCell(message), fileUrl, id, '알림 발송 전']);
      const row = sheet.getLastRow();
      SpreadsheetApp.flush();
      try {
        MailApp.sendEmail({to:NOTIFY_EMAIL, subject:'[개토맘스튜디오] 새 문의가 도착했습니다', body:'새 문의가 접수되었습니다.\n문의 유형: ' + type + '\n이름: ' + name + '\n접수 번호: ' + id + '\n문의 내용 확인: ' + SpreadsheetApp.openById(bookId).getUrl()});
        sheet.getRange(row, 9).setValue('발송 완료');
      } catch (mailError) {
        sheet.getRange(row, 9).setValue('발송 실패: ' + String(mailError).slice(0, 300));
      }
      return reply({requestId:id, ok:true});
    } finally { lock.releaseLock(); }
  } catch (error) {
    return reply({requestId:id, ok:false, message:String(error.message || error).slice(0, 200)});
  }
}
