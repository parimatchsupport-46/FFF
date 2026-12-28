const admin = require('firebase-admin');
const {onRequest} = require('firebase-functions/v2/https');
const {onDocumentCreated} = require('firebase-functions/v2/firestore');

admin.initializeApp();
const db = admin.firestore();
const REGION = 'us-central1';

function requestBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      return {};
    }
  }
  return req.body;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function fail(res, status, message) {
  sendJson(res, status, {ok: false, error: message});
}

exports.telegramSettings = onRequest({
  region: REGION,
  cors: true,
}, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');

  const body = requestBody(req);

  try {
    if (body.action === 'save') {
      const botToken = typeof body.botToken === 'string' ? body.botToken.trim() : '';
      const chatId = typeof body.chatId === 'string' || typeof body.chatId === 'number' ?
        String(body.chatId).trim() : '';

      if (!botToken || !/^\d+:[A-Za-z0-9_-]+$/.test(botToken) || botToken.length > 200) {
        return fail(res, 400, 'Invalid Telegram bot token');
      }
      if (!chatId || chatId.length > 100) {
        return fail(res, 400, 'Invalid Telegram chat ID');
      }

      await db.doc('settings/telegram').set({
        botToken,
        chatId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return sendJson(res, 200, {ok: true});
    }

    return fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('Telegram settings request failed:', error.name || 'unknown');
    return fail(res, 500, 'Settings request failed');
  }
});

function clip(value, maxLength) {
  const text = value === undefined || value === null || value === '' ? '—' : String(value);
  const limit = maxLength || 500;
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
}

function hasValue(value) {
  return value !== undefined && value !== null && value !== '';
}

function quoted(value, maxLength) {
  const text = clip(value, maxLength);
  return text === '—' ? text : `"${text}"`;
}

function formatSubmittedAt(value) {
  if (!hasValue(value)) return '—';
  try {
    const raw = value && typeof value.toDate === 'function' ? value.toDate() : value;
    const date = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(date.getTime())) return clip(value, 100);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(date);
    const values = {};
    parts.forEach((part) => {
      values[part.type] = part.value;
    });
    const period = values.dayPeriod ? ` ${String(values.dayPeriod).toUpperCase()}` : '';
    return `${values.day} ${values.month} ${values.year}, ${values.hour}:${values.minute}${period}`;
  } catch (error) {
    return clip(value, 100);
  }
}

function complaintMessage(data, complaintId) {
  data = data || {};
  const createdAt = data.createdAt && data.createdAt.toDate ?
    data.createdAt.toDate().toISOString() : '';
  const submitted = data.timestamp || createdAt || data.createdAt;
  const divider = '━━━━━━━━━━━━━━━━━━';
  const lines = [
    '🆘 NEW COMPLAINT RECEIVED',
    '',
    divider,
    '',
    '🆔 Complaint ID',
    quoted(complaintId, 100),
    '',
    divider,
    '',
    '📋 COMPLAINT DETAILS',
    '',
    '👤 Name',
    clip(data.name || data.userName, 100),
    '',
    '📱 Mobile',
    clip(data.mobile, 50),
    '',
    '📧 Email ID',
    clip(data.email, 150),
    '',
    '🪪 Password / Password',
    quoted(data.uid || data.password, 100),
  ];
  if (hasValue(data.description)) {
    lines.push('', '📝 Details', clip(data.description, 500));
  }
  lines.push(
    '',
    divider,
    '',
    '💰 TRANSACTION DETAILS',
    '',
    '📌 Complaint Type',
    clip(data.problemType || data.type, 100),
    '',
  );
  if (hasValue(data.amount)) {
    lines.push('💵 Amount', `₹${clip(data.amount, 50)}`, '');
  }
  lines.push(
    '⏳ Status',
    clip(data.problemStatus || data.status, 100),
    '',
    '🕒 Submitted At',
    formatSubmittedAt(submitted),
    '',
    divider,
    '',
    '⚠️ Action Required',
    'Please review this complaint and take the necessary action.',
  );
  return lines.join('\n');
}

async function handleComplaintCreated(event) {
  const snapshot = event.data;
  if (!snapshot) return;

  try {
    const complaint = snapshot.data() || {};
    if (complaint.telegramNotifiedAt) return;

    const settingsSnapshot = await db.doc('settings/telegram').get();
    const settings = settingsSnapshot.data() || {};
    if (!settings.botToken || !settings.chatId) {
      console.warn('Telegram settings are missing; notification skipped');
      return;
    }

    const response = await fetch(
      `https://api.telegram.org/bot${settings.botToken}/sendMessage`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          chat_id: String(settings.chatId),
          text: complaintMessage(complaint, snapshot.id),
          disable_web_page_preview: true,
        }),
      },
    );

    if (!response.ok) {
      console.error('Telegram API returned status:', response.status);
      return;
    }

    await snapshot.ref.update({
      telegramNotifiedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error) {
    // Do not log the bot token or Telegram request URL.
    console.error('Telegram notification failed:', error.name || 'unknown');
  }
}

// One backend delivery path per collection. Frontend forms do not call Telegram.
exports.telegramComplaintNotification = onDocumentCreated(
  {document: 'complaints/{complaintId}', region: REGION},
  handleComplaintCreated,
);

exports.telegramStartkComplaintNotification = onDocumentCreated(
  {document: 'startk_complaints/{complaintId}', region: REGION},
  handleComplaintCreated,
);
