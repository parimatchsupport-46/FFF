/*
 * Direct frontend Telegram notification — LOCAL TESTING PLACEHOLDER ONLY.
 *
 * Do not put a real bot token in a public/deployed JavaScript file.
 * Anyone who can open this file can read the token and control the bot.
 * For production, use the secure Cloud Function in functions/index.js instead.
 *
 * To test locally, replace the two placeholders below with your own test
 * credentials and keep this file local. The default placeholders disable
 * network requests so a complaint submission never sends a test message.
 */
(function (window) {
    'use strict';

    var CONFIG = {
        botToken: 'PASTE_YOUR_TELEGRAM_BOT_TOKEN_HERE',
        chatId: 'PASTE_YOUR_TELEGRAM_CHAT_ID_HERE'
    };

    function isConfigured() {
        return /^\d+:[A-Za-z0-9_-]+$/.test(CONFIG.botToken) &&
            CONFIG.chatId && CONFIG.chatId.indexOf('PASTE_') !== 0;
    }

    function clip(value, maxLength) {
        if (value === undefined || value === null || value === '') return '—';
        var text = String(value);
        var limit = maxLength || 300;
        return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
    }

    function hasValue(value) {
        return value !== undefined && value !== null && value !== '';
    }

    function quoted(value, maxLength) {
        var text = clip(value, maxLength);
        return text === '—' ? text : '"' + text + '"';
    }

    function formatSubmittedAt(value) {
        if (!hasValue(value)) return '—';
        try {
            var raw = value && typeof value.toDate === 'function' ? value.toDate() : value;
            var date = raw instanceof Date ? raw : new Date(raw);
            if (isNaN(date.getTime())) return clip(value, 100);
            var parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            }).formatToParts(date);
            var values = {};
            parts.forEach(function (part) { values[part.type] = part.value; });
            var period = values.dayPeriod ? ' ' + String(values.dayPeriod).toUpperCase() : '';
            return values.day + ' ' + values.month + ' ' + values.year + ', ' +
                values.hour + ':' + values.minute + period;
        } catch (error) {
            return clip(value, 100);
        }
    }

    function complaintMessage(payload, complaintId) {
        payload = payload || {};
        var divider = '━━━━━━━━━━━━━━━━━━';
        var lines = [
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
            clip(payload.name || payload.userName, 100),
            '',
            '📱 Mobile',
            clip(payload.mobile, 50),
            '',
            '📧 Email ID',
            clip(payload.email, 150),
            '',
            '🪪 UID / Password',
            quoted(payload.uid || payload.password, 100)
        ];
        if (hasValue(payload.description)) {
            lines.push('', '📝 Details', clip(payload.description, 500));
        }
        lines.push(
            '',
            divider,
            '',
            '💰 TRANSACTION DETAILS',
            '',
            '📌 Complaint Type',
            clip(payload.problemType || payload.type, 100),
            ''
        );
        if (hasValue(payload.amount)) {
            lines.push('💵 Amount', '₹' + clip(payload.amount, 50), '');
        }
        lines.push(
            '⏳ Status',
            clip(payload.problemStatus || payload.status, 100),
            '',
            '🕒 Submitted At',
            formatSubmittedAt(payload.timestamp || payload.createdAt),
            '',
            divider,
            '',
            '⚠️ Action Required',
            'Please review this complaint and take the necessary action.'
        );
        return lines.join('\n');
    }

    function notifyComplaint(payload, complaintId) {
        if (!isConfigured()) {
            return Promise.resolve({
                ok: false,
                skipped: true,
                reason: 'Telegram placeholder config is not filled; no request was sent.'
            });
        }

        return fetch('https://api.telegram.org/bot' + CONFIG.botToken + '/sendMessage', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                chat_id: CONFIG.chatId,
                text: complaintMessage(payload || {}, complaintId),
                disable_web_page_preview: true
            })
        }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (data) {
                if (!response.ok || !data.ok) {
                    throw new Error(data.description || 'Telegram notification failed');
                }
                return data;
            });
        });
    }

    window.CRBTelegram = {
        notifyComplaint: notifyComplaint
    };
})(window);
