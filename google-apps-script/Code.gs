const OTP_TTL = 600;
const SESSION_TTL = 12 * 60 * 60 * 1000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const EVENT_KINDS = new Set([
  'sign_in', 'sign_out', 'page_open', 'page_restore', 'connected_time', 'active_time',
  'click', 'reader_open', 'list_add', 'list_remove', 'audio_playing', 'audio_pause',
  'audio_seeked', 'audio_ended', 'audio_time', 'note_create', 'note_update', 'note_delete',
]);

// Run once in the owner's editor. The accounts spreadsheet stays private in My Drive.
function configurarBiblioteca() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('accounts')) return;
  const analysis = analysisBook_();
  if (!analysis.getSheetByName('Eventos') || !analysis.getSheetByName('Perfiles')) throw new Error('Revisá las pestañas de análisis.');
  MailApp.getRemainingDailyQuota();
  const book = SpreadsheetApp.create('Biblioteca +TEC · Matrícula y cuentas privadas');
  const roster = book.getSheets()[0].setName('Cursada');
  roster.appendRow(['email', 'commission']);
  book.insertSheet('Cuentas').appendRow(['email', 'participant_id', 'external_consent', 'first_name', 'last_name']);
  book.insertSheet('Sesiones').appendRow(['session_id', 'proof', 'email', 'audience', 'expires']);
  book.getSheets().forEach(sheet => sheet.setFrozenRows(1));
  props.setProperties({ accounts: book.getId(), secret: Utilities.getUuid() + Utilities.getUuid() });
  console.log(book.getUrl());
}

function doGet() {
  return json_({ ok: Boolean(PropertiesService.getScriptProperties().getProperty('accounts')), service: 'Biblioteca +TEC' });
}

function doPost(event) {
  try {
    const raw = event.postData.contents;
    if (raw.length > 24000) return json_({ ok: false, status: 400 });
    return json_({ ok: true, data: process_(JSON.parse(raw)) });
  } catch (error) {
    return json_({ ok: false, status: error.status || 503 });
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function analysisBook_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('analysisSheet'));
}

function reject_(status) {
  throw Object.assign(new Error('Solicitud rechazada'), { status });
}

function process_(input) {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('secret');
  if (!secret) reject_(503);
  const book = SpreadsheetApp.openById(props.getProperty('accounts'));
  if (input.action === 'send') return sendCode_(input, book, secret);
  return locked_(() => {
    if (input.action === 'verify') return verifyCode_(input, book, secret);
    const session = authenticate_(input.token, book, secret);
    if (input.action === 'logout') {
      session.sheet.deleteRow(session.row);
      return null;
    }
    if (input.action === 'withdraw' && session.audience === 'external') {
      const accounts = book.getSheetByName('Cuentas');
      accounts.getRange(findRow_(accounts, session.email), 3).clearContent();
      session.sheet.deleteRow(session.row);
      return null;
    }
    const identity = identity_(book, session.email, session.audience);
    if (input.action === 'identity') return identity;
    if (input.action === 'events') return appendEvents_(input.batch, identity);
    reject_(400);
  });
}

function locked_(operation) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) reject_(503);
  try {
    const result = operation();
    SpreadsheetApp.flush();
    return result;
  } finally { lock.releaseLock(); }
}

function findRow_(sheet, value) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return 0;
  return sheet.getRange(2, 1, rows, 1).createTextFinder(value).matchCase(false)
    .matchEntireCell(true).findNext()?.getRow() || 0;
}

function identity_(book, email, audience) {
  const roster = book.getSheetByName('Cursada');
  const rosterRow = findRow_(roster, email);
  const commission = rosterRow ? String(roster.getRange(rosterRow, 2).getDisplayValue()).trim() : '';
  const accounts = book.getSheetByName('Cuentas');
  const accountRow = findRow_(accounts, email);
  const account = accountRow ? accounts.getRange(accountRow, 2, 1, 2).getValues()[0] : [];
  const resolved = commission ? 'course' : account[1] ? 'external' : '';
  if (!resolved || (audience && resolved !== audience)) reject_(403);
  return { id: account[0] || '', audience: resolved, commission };
}

function hash_(value, secret) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value, secret));
}

function matchProof_(actual, expected) {
  if (typeof actual !== 'string' || actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return difference === 0;
}

function email_(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[a-z0-9][a-z0-9.!#$%&'*+\/=?^_`{|}~-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) reject_(400);
  return email;
}

function mode_(value) {
  if (!['course', 'external', 'existing'].includes(value)) reject_(400);
  return value;
}

function sendCode_(input, book, secret) {
  const email = email_(input.email);
  const mode = mode_(input.mode);
  const cache = CacheService.getScriptCache();
  const key = hash_('otp:' + email, secret);
  const nonce = locked_(() => {
    if (cache.get('rate:' + key)) reject_(429);
    cache.put('rate:' + key, '1', 60);
    if (mode !== 'external') {
      try { identity_(book, email, mode === 'course' ? 'course' : undefined); }
      catch (error) { if (error.status === 403) return; throw error; }
    }
    const count = Number(cache.get('mail-minute') || 0);
    if (count >= 30 || MailApp.getRemainingDailyQuota() < 1) reject_(429);
    cache.put('mail-minute', String(count + 1), 60);
    const code = String(parseInt(Utilities.getUuid().slice(0, 8), 16) % 100000000).padStart(8, '0');
    cache.put(key, JSON.stringify({ proof: hash_(mode + ':' + code, secret), attempts: 0, until: Date.now() + OTP_TTL * 1000 }), OTP_TTL);
    return code;
  });
  if (nonce) {
    try {
      MailApp.sendEmail({
        to: email, name: 'Biblioteca Digital +TEC', subject: 'Tu código de acceso a la Biblioteca +TEC',
        body: 'Tu código de acceso es ' + nonce + '. Vence en 10 minutos y se usa una sola vez. Si no lo solicitaste, podés ignorar este correo.',
      });
    } catch (error) {
      cache.remove(key);
      throw error;
    }
  }
  return null;
}

function verifyCode_(input, book, secret) {
  const email = email_(input.email);
  const mode = mode_(input.mode);
  if (!/^\d{8}$/.test(input.code || '')) reject_(400);
  const cache = CacheService.getScriptCache();
  const key = hash_('otp:' + email, secret);
  const challenge = JSON.parse(cache.get(key) || 'null');
  if (!challenge || challenge.until <= Date.now()) reject_(401);
  if (!matchProof_(challenge.proof, hash_(mode + ':' + input.code, secret))) {
    challenge.attempts++;
    if (challenge.attempts >= 5) cache.remove(key);
    else cache.put(key, JSON.stringify(challenge), Math.max(1, Math.ceil((challenge.until - Date.now()) / 1000)));
    reject_(401);
  }
  const accounts = book.getSheetByName('Cuentas');
  let accountRow = findRow_(accounts, email);
  let identity;
  if (mode === 'external') {
    const profile = input.profile || {};
    const firstName = plain_(profile.first_name, 100);
    const lastName = plain_(profile.last_name, 100);
    if (input.consent !== true || !firstName || !lastName) reject_(400);
    const roster = book.getSheetByName('Cursada');
    const rosterRow = findRow_(roster, email);
    if (rosterRow && roster.getRange(rosterRow, 2).getDisplayValue().trim()) reject_(403);
    const participant = accountRow ? accounts.getRange(accountRow, 2).getValue() : Utilities.getUuid();
    const registration = [new Date(), firstName, lastName];
    saveProfile_(participant, profile);
    if (accountRow) accounts.getRange(accountRow, 3, 1, registration.length).setValues([registration]);
    else accounts.appendRow([email, participant, ...registration]);
    identity = { id: participant, audience: 'external', commission: '' };
  } else {
    identity = identity_(book, email, mode === 'course' ? 'course' : undefined);
    if (!accountRow) {
      identity.id = Utilities.getUuid();
      accounts.appendRow([email, identity.id, '']);
    }
  }
  const sessions = book.getSheetByName('Sesiones');
  const id = Utilities.getUuid();
  const token = id + '.' + Utilities.getUuid() + Utilities.getUuid();
  const expires = Date.now() + SESSION_TTL;
  sessions.appendRow([id, hash_(token, secret), email, identity.audience, expires]);
  cache.remove(key);
  return { token, expires, identity };
}

function authenticate_(token, book, secret) {
  if (typeof token !== 'string' || token.length !== 109 || !UUID.test(token.slice(0, 36))) reject_(401);
  const sheet = book.getSheetByName('Sesiones');
  const row = findRow_(sheet, token.slice(0, 36));
  if (!row) reject_(401);
  const [proof, email, audience, expires] = sheet.getRange(row, 2, 1, 4).getValues()[0];
  if (expires <= Date.now() || !matchProof_(proof, hash_(token, secret))) reject_(401);
  return { sheet, row, email, audience };
}

function plain_(value, length) {
  const text = typeof value === 'string' ? value.trim().slice(0, length) : '';
  return /^[=+@-]/.test(text) ? "'" + text : text;
}

function option_(value, choices) {
  return choices.includes(value) ? value : '';
}

function saveProfile_(participant, profile) {
  const sheet = analysisBook_().getSheetByName('Perfiles');
  const age = Number.isInteger(profile.age) && profile.age >= 0 && profile.age <= 125 ? profile.age : null;
  const band = age === null ? '' : age < 18 ? 'Menos de 18' : age < 25 ? '18 a 24' : age < 35 ? '25 a 34'
    : age < 45 ? '35 a 44' : age < 55 ? '45 a 54' : '55 o más';
  const values = [participant, band,
    option_(profile.sex, ['female', 'male', 'intersex', 'other', 'prefer_not']),
    option_(profile.gender, ['woman', 'man', 'nonbinary', 'other', 'prefer_not']),
    plain_(profile.study_institution, 160), plain_(profile.study_program, 160),
    option_(profile.visit_purpose, ['study', 'teaching', 'research', 'personal', 'other', 'prefer_not'])];
  const row = findRow_(sheet, participant);
  if (row) sheet.getRange(row, 1, 1, values.length).setValues([values]);
  else sheet.appendRow(values);
}

function appendEvents_(batch, identity) {
  if (!Array.isArray(batch) || !batch.length || batch.length > 40) reject_(400);
  const sheet = analysisBook_().getSheetByName('Eventos');
  const valid = batch.filter(event => event && UUID.test(event.id) && UUID.test(event.visit) && UUID.test(event.view) &&
    EVENT_KINDS.has(event.kind) && /^[a-z0-9-]{1,80}$/.test(event.page) &&
    Math.abs(Date.now() - Date.parse(event.at)) < 2 * 86400000);
  if (!valid.length) return null;
  const count = sheet.getLastRow() - 1;
  const seen = new Set(count < 1 ? [] : sheet.getRange(2, 3, count, 1)
    .createTextFinder(valid.map(event => event.id).join('|')).useRegularExpression(true)
    .matchEntireCell(true).findAll().map(cell => cell.getValue()));
  const received = new Date();
  const rows = [];
  for (const event of valid) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    rows.push([identity.id, plain_(identity.commission, 100), event.id, event.visit, event.view,
      event.page, new Date(event.at), received, event.kind, /^[a-z0-9_-]{1,80}$/.test(event.action) ? event.action : '',
      bounded_(event.ms, 60000), bounded_(event.position_ms, 86400000), identity.audience]);
  }
  if (rows.length) {
    const last = sheet.getLastRow();
    if (last + rows.length > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1000);
    sheet.getRange(last + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  return null;
}

function bounded_(value, limit) {
  return Number.isInteger(value) && value >= 0 && value <= limit ? value : '';
}
