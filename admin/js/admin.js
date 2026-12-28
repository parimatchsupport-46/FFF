/* ==========================================================
   ADMIN APP — shared mobile UI with combined Comaplin + Startk Bet complaints
   ========================================================== */
(function () {
    var $ = function (id) { return document.getElementById(id); };

    /* ---------- view refs ---------- */
    var viewApp = $('viewApp');
    var pageHome = $('pageHome'), pageSettings = $('pageSettings'), pageDetail = $('pageDetail');
    var tabHome = $('tabHome'), tabSettings = $('tabSettings'), tabbar = $('tabbar');
    var modeBadge = $('modeBadge');
    var detailContent = $('detailContent'), detailBackBtn = $('detailBackBtn');

    /* ---------- home refs ---------- */
    var listEl = $('complaintList'), emptyEl = $('emptyState'),
        emptyTitle = $('emptyTitle'), emptyText = $('emptyText');
    var searchInput = $('searchInput'), typeFilter = $('typeFilter');
    var statTotal = $('statTotal'), statToday = $('statToday');
    var lightbox = $('lightbox'), lightboxImg = $('lightboxImg');
    var toast = $('toast');

    /* ---------- settings refs ---------- */
    var supportWhatsapp = $('supportWhatsapp'), supportWhatsappStartk = $('supportWhatsappStartk');
    var saveContact = $('saveContact'), storedCount = $('storedCount');
    var telegramFields = $('telegramFields'), telegramBotToken = $('telegramBotToken'),
        telegramChatId = $('telegramChatId'), saveTelegram = $('saveTelegram'),
        telegramStatus = $('telegramStatus');
    var installAppBtn = $('installAppBtn'), installStatus = $('installStatus');
    var deferredInstallPrompt = null;
    var telegramFunctionUrl = 'https://us-central1-' +
        (window.FIREBASE_CONFIG.projectId || 'aabis-boy') + '.cloudfunctions.net/telegramSettings';
    var exportBtn = $('exportBtn');
    var modePill = $('modePill'), modeText = $('modeText'), modeHelp = $('modeHelp');
    var dataHelp = $('dataHelp');

    var PIN_STORAGE_KEY = 'crorebet_admin_pin_fingerprint_v1';
    var PIN_UNLOCK_KEY = 'crorebet_admin_pin_unlocked_v1';
    var all = [];
    var appStarted = false;
    var currentDetailId = null;
    var currentUnsubscribe = null;
    var loadSequence = 0;
    var pinLock = $('pinLock'), pinForm = $('pinForm'), pinInput = $('pinInput'),
        pinConfirmInput = $('pinConfirmInput'), pinUnlockBtn = $('pinUnlockBtn'),
        pinStatus = $('pinStatus'), pinTitle = $('pinTitle'),
        pinDescription = $('pinDescription'), pinSubmitLabel = $('pinSubmitLabel');
    var pinMode = 'unlock';
    var runtimePin = '';
    var lastConfigRaw = '';

    var esc = window.crbEscape;

    /* ==========================================================
       PROJECT + VIEW HELPERS
       ========================================================== */
    function projectFor(key) {
        return window.crbProjectFor ? crbProjectFor(key || 'comaplin') : { key: 'comaplin', name: 'Comaplin', collection: 'complaints', logo: '../mixed/assets/crorebet-logo.png' };
    }

    function settingsKey(key) {
        return key === 'startk' ? 'startk_bet_admin_settings_v1' : 'crorebet_admin_settings_v1';
    }

    function whatsappDocument(key) {
        return key === 'startk' ? 'startk_whatsapp' : 'whatsapp';
    }

    function showApp() {
        viewApp.hidden = false;
        window.scrollTo(0, 0);
        if (!appStarted) {
            appStarted = true;
            startApp();
        }
    }

    function goPage(which) {
        which = which || 'home';
        var home = which === 'home';
        var settings = which === 'settings';
        var detail = which === 'detail';
        pageHome.hidden = !home;
        pageSettings.hidden = !settings;
        pageDetail.hidden = !detail;
        tabHome.classList.toggle('active', home);
        tabSettings.classList.toggle('active', settings);
        tabbar.hidden = detail;
        window.scrollTo(0, 0);
    }

    tabHome.addEventListener('click', function () { goPage('home'); });
    tabSettings.addEventListener('click', function () { goPage('settings'); });
    detailBackBtn.addEventListener('click', function () {
        currentDetailId = null;
        goPage('home');
    });

    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { toast.classList.remove('show'); }, 1700);
    }

    function setButtonLabel(button, text) {
        var label = button.querySelector ? button.querySelector('.btn-label') : null;
        if (label) label.textContent = text;
        else button.textContent = text;
    }

    function updateBadge() {
        var mode = window.crbMode ? crbMode() : 'local';
        modeBadge.textContent = mode === 'firestore' ? 'Firestore' : 'Local Storage';
        modeBadge.className = 'mode-badge ' + (mode === 'firestore' ? 'firestore' : 'local');
    }

    /* ==========================================================
       COMBINED LOADING — both projects, no switch
       ========================================================== */
    function watchCombined() {
        if (!window.crbWatchAllComplaints) {
            load(false);
            return;
        }
        currentUnsubscribe = crbWatchAllComplaints(function (items, mode, err) {
            all = items;
            render();
            if (err) showToast('Could not reach Firestore — showing local data');
        });
    }

    /* ==========================================================
       HOME — complaints list
       ========================================================== */
    function typeClass(type) {
        if (type === 'Deposit') return 'deposit';
        if (type === 'Withdrawal') return 'withdrawal';
        return 'email';
    }

    function typeIcon(type) {
        if (type === 'Deposit') return 'wallet-cards';
        if (type === 'Withdrawal') return 'arrow-up-right';
        return 'user-round';
    }

    function copyText(text, btn) {
        if (!text) return;
        var done = function () {
            btn.classList.add('copied');
            showToast('Copied: ' + text);
            setTimeout(function () { btn.classList.remove('copied'); }, 1400);
        };
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(done).catch(fallback);
        } else {
            fallback();
        }
        function fallback() {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); done(); }
            catch (e) { alert('Copy failed'); }
            document.body.removeChild(ta);
        }
    }

    var DELETE_ICON = '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-trash"></use></svg>';
    var COPY_ICON = '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><use href="#lucide-copy"></use></svg>';

    function field(label, value, copyable) {
        var has = value != null && String(value).trim() !== '';
        var html = '<div class="cc-field">';
        html += '<div class="f-label">' + esc(label) + '</div>';
        html += '<div class="f-value' + (has ? '' : ' empty') + '">';
        html += '<span>' + (has ? esc(value) : '&mdash;') + '</span>';
        if (has && copyable) {
            html += '<button class="copy-btn" data-copy="' + esc(value) + '" aria-label="Copy ' + esc(label) + '">' + COPY_ICON + '</button>';
        }
        html += '</div></div>';
        return html;
    }

    function projectBadge(complaint) {
        var project = projectFor(complaint.projectKey || 'comaplin');
        var logoClass = project.key === 'startk' ? 'startk-logo' : '';
        return '<div class="complaint-project"><img class="' + logoClass + '" src="' + esc(project.logo) + '" alt="' + esc(project.name) + ' logo"><span>' + esc(project.name) + '</span></div>';
    }

    function render() {
        var q = searchInput.value.trim().toLowerCase();
        var tf = typeFilter.value;
        var items = all.filter(function (c) {
            if (tf && c.type !== tf) return false;
            if (!q) return true;
            var hay = [c.ref, c.userName, c.name, c.email, c.mobile, c.code, c.uid, c.amount, c.problem, c.problemStatus, c.problemType, c.description, c.type, c.projectName]
                .join(' ').toLowerCase();
            return hay.indexOf(q) !== -1;
        });

        statTotal.textContent = all.length;
        statToday.textContent = all.filter(function (c) { return crbIsToday(c.createdAt); }).length;

        if (!items.length) {
            listEl.innerHTML = '';
            emptyEl.classList.add('show');
            if (all.length && (q || tf)) {
                emptyTitle.textContent = 'No matching complaints';
                emptyText.textContent = 'Try a different search term or clear the filter.';
            } else {
                emptyTitle.textContent = 'No complaints yet';
                emptyText.textContent = 'New complaints will appear here.';
            }
            return;
        }

        emptyEl.classList.remove('show');
        var html = '';
        items.forEach(function (c) {
            var isAccount = c.type === 'Account Problem';
            var problemLabel = isAccount ? 'Account Problem' : (c.type === 'Deposit' ? 'Deposit Problem' : 'Withdrawal Problem');
            var amountLabel = isAccount ? 'Account Details' : (c.type === 'Deposit' ? 'Deposit Amount' : 'Withdrawal Amount');
            var amountValue = isAccount ? (c.description || '') : (c.amount || '');

            html += '<div class="card3d complaint">';
            html += projectBadge(c);
            html += '<div class="cc-head" role="button" tabindex="0" data-open-id="' + esc(c.id || c.ref) + '">';
            html += '<span class="chip ' + typeClass(c.type) + '"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-' + typeIcon(c.type) + '"></use></svg>' + esc(c.type) + '</span>';
            html += '<span class="cc-ref">' + esc(c.ref) + '</span>';
            html += '<svg class="cc-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-chevron-down"></use></svg>';
            if (c.id) {
                html += '<button type="button" class="delete-complaint" data-delete-id="' + esc(c.id) + '" aria-label="Delete complaint ' + esc(c.ref) + '" title="Delete complaint">' + DELETE_ICON + '</button>';
            }
            html += '<div class="cc-meta">';
            html += '<span class="cc-name"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-user"></use></svg><span>' + esc(c.userName || '—') + '</span></span>';
            html += '<span class="cc-time"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-clock"></use></svg>' + esc(crbFormatDate(c.createdAt)) + '</span>';
            html += '</div></div>';
            html += '<div class="cc-body"><div class="cc-grid">';
            html += field('Reference ID', c.ref, false);
            html += field('User Name', c.userName, false);
            html += field('Mobile Number', c.mobile, true);
            html += field('Email ID', c.email, true);
            html += field('UID / Code', c.code, true);
            html += field(amountLabel, amountValue, false);
            html += field(problemLabel, c.problem, false);
            html += field('Submitted On', crbFormatDate(c.createdAt), false);
            html += '</div>';
            html += '<div class="cc-image-wrap">';
            html += '<div class="img-label"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-file-image"></use></svg>Uploaded Screenshot</div>';
            if (c.imageThumb) {
                html += '<img src="' + esc(c.imageThumb) + '" alt="Complaint screenshot" class="lb-trigger">';
            } else {
                html += '<div class="no-image">No image uploaded' + (c.imageName ? ' (' + esc(c.imageName) + ')' : '') + '</div>';
            }
            html += '</div></div></div>';
        });
        listEl.innerHTML = html;
    }

    function detailLabel(key) {
        var text = String(key).replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ');
        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    function detailValue(value) {
        if (value && typeof value.toDate === 'function') {
            try { return crbFormatDate(value.toDate().toISOString()); } catch (e) { /* fallback */ }
        }
        if (typeof value === 'object') {
            try { return JSON.stringify(value); } catch (e) { return String(value); }
        }
        return value;
    }

    function detailFields(c) {
        var isAccount = c.type === 'Account Problem';
        var type = c.problemType || (isAccount ? 'Account Problem' : c.type + ' Problem');
        var status = c.problemStatus || c.status || c.problem || '';
        var amountLabel = isAccount ? 'Account Details' : (c.type === 'Deposit' ? 'Deposit Amount' : 'Withdrawal Amount');
        var project = projectFor(c.projectKey || 'comaplin');
        var fields = [
            { label: 'Project', value: project.name },
            { label: 'Reference ID', value: c.ref },
            { label: 'User Name', value: c.userName },
            { label: 'Mobile Number', value: c.mobile, copy: true },
            { label: 'Email ID', value: c.email, copy: true },
            { label: 'UID / Code', value: c.code, copy: true },
            { label: 'Complaint Type', value: type },
            { label: 'Status', value: status },
            { label: amountLabel, value: isAccount ? c.description : c.amount },
            { label: 'Submitted On', value: crbFormatDate(c.createdAt) }
        ];
        if (c.description && !isAccount) fields.push({ label: 'Description', value: c.description });
        if (c.imageName) fields.push({ label: 'Image Name', value: c.imageName });
        if (c.id) fields.push({ label: 'Record ID', value: c.id });

        var covered = {
            ref: true, userName: true, name: true, mobile: true, email: true,
            code: true, uid: true, problemType: true, type: true,
            problemStatus: true, status: true, problem: true, amount: true,
            description: true, createdAt: true, timestamp: true, imageName: true,
            id: true, image: true, imageThumb: true, createdAtServer: true,
            project: true, projectKey: true, projectName: true, projectLogo: true
        };
        Object.keys(c).forEach(function (key) {
            var value = c[key];
            if (covered[key] || value === undefined || value === null || value === '') return;
            fields.push({ label: detailLabel(key), value: detailValue(value) });
        });
        return fields;
    }

    function renderDetail(c) {
        var html = '<div class="card3d detail-card">';
        html += projectBadge(c);
        html += '<div class="cc-grid">';
        detailFields(c).forEach(function (item) {
            html += field(item.label, item.value, item.copy === true);
        });
        html += '</div><div class="cc-image-wrap">';
        html += '<div class="img-label"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#lucide-file-image"></use></svg>Screenshot</div>';
        if (c.imageThumb) {
            html += '<img src="' + esc(c.imageThumb) + '" alt="Complaint screenshot" class="lb-trigger detail-image">';
        } else {
            html += '<div class="no-image">No screenshot</div>';
        }
        html += '</div>';
        if (c.id) {
            html += '<div class="detail-actions"><button type="button" class="btn btn-danger" data-detail-delete-id="' + esc(c.id) + '">' + DELETE_ICON + '<span class="btn-label">Delete</span></button></div>';
        }
        html += '</div>';
        detailContent.innerHTML = html;
    }

    function openDetail(c) {
        if (!c) return;
        currentDetailId = c.id || c.ref;
        renderDetail(c);
        goPage('detail');
    }

    function deleteComplaint(complaint, button) {
        if (!complaint || !complaint.id || !button) return;
        // Exactly one confirmation; the data layer never asks again.
        if (!confirm('Delete complaint ' + (complaint.ref || '') + '? This cannot be undone.')) return;
        var requestedKey = complaint.projectKey || 'comaplin';
        button.disabled = true;
        crbDeleteComplaint(complaint.id, function (res) {
            button.disabled = false;
            if (res.ok) {
                showToast('Complaint deleted');
                currentDetailId = null;
                goPage('home');
                load(false);
                refreshCount();
            } else {
                console.error('Could not delete complaint:', res.error);
                showToast('Could not delete complaint — try again');
            }
        }, requestedKey);
    }

    listEl.addEventListener('click', function (e) {
        var deleteBtn = e.target.closest('.delete-complaint');
        if (deleteBtn) {
            e.preventDefault(); e.stopPropagation();
            var deleteId = deleteBtn.getAttribute('data-delete-id');
            var complaint = all.filter(function (c) { return c.id === deleteId; })[0];
            deleteComplaint(complaint, deleteBtn);
            return;
        }
        var cb2 = e.target.closest('.copy-btn');
        if (cb2) {
            e.stopPropagation();
            copyText(cb2.getAttribute('data-copy'), cb2);
            return;
        }
        var img = e.target.closest('.lb-trigger');
        if (img) {
            lightboxImg.src = img.src;
            lightbox.classList.add('show');
            return;
        }
        var head = e.target.closest('.cc-head');
        if (head) {
            var openId = head.getAttribute('data-open-id');
            var selected = all.filter(function (c) { return (c.id || c.ref) === openId; })[0];
            if (selected) openDetail(selected);
        }
    });

    detailContent.addEventListener('click', function (e) {
        var deleteBtn = e.target.closest('[data-detail-delete-id]');
        if (deleteBtn) {
            e.preventDefault(); e.stopPropagation();
            var id = deleteBtn.getAttribute('data-detail-delete-id');
            var complaint = all.filter(function (c) { return c.id === id; })[0];
            deleteComplaint(complaint, deleteBtn);
            return;
        }
        var copyBtn = e.target.closest('.copy-btn');
        if (copyBtn) {
            e.stopPropagation();
            copyText(copyBtn.getAttribute('data-copy'), copyBtn);
            return;
        }
        var image = e.target.closest('.lb-trigger');
        if (image) {
            lightboxImg.src = image.src;
            lightbox.classList.add('show');
        }
    });

    listEl.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var head = e.target.closest('.cc-head');
        if (!head) return;
        e.preventDefault();
        var openId = head.getAttribute('data-open-id');
        var selected = all.filter(function (c) { return (c.id || c.ref) === openId; })[0];
        if (selected) openDetail(selected);
    });

    lightbox.addEventListener('click', function () {
        lightbox.classList.remove('show');
        lightboxImg.src = '';
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            lightbox.classList.remove('show');
            lightboxImg.src = '';
        }
    });
    searchInput.addEventListener('input', render);
    typeFilter.addEventListener('change', render);
    $('refreshBtn').addEventListener('click', function () { load(true); });

    function load(showSpinner) {
        var sequence = ++loadSequence;
        emptyEl.classList.remove('show');
        listEl.innerHTML = '<div class="loading-row"><div class="lr-spin"></div>Loading complaints...</div>';
        crbGetAllComplaints(function (items, mode, err) {
            if (sequence !== loadSequence) return;
            all = items;
            render();
            if (err) showToast('Could not reach Firestore — showing local data');
            else if (showSpinner) showToast('Refreshed');
        });
    }

    /* ==========================================================
       SETTINGS
       ========================================================== */
    function firebaseDb() {
        return (window.crbFirebase && window.crbFirebase.enabled) ? window.crbFirebase.db : null;
    }

    function telegramRequest(action, extra) {
        var body = Object.assign({ action: action }, extra || {});
        return fetch(telegramFunctionUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (data) {
                if (!response.ok || !data.ok) throw new Error(data.error || 'Request failed');
                return data;
            });
        });
    }

    saveTelegram.addEventListener('click', function () {
        var botToken = telegramBotToken.value.trim();
        var chatId = telegramChatId.value.trim();
        if (!botToken || !chatId) {
            telegramStatus.textContent = 'Bot token aur chat ID dono enter karein.';
            return;
        }
        saveTelegram.disabled = true;
        telegramStatus.textContent = 'Telegram settings save ho rahi hain...';
        telegramRequest('save', { botToken: botToken, chatId: chatId }).then(function () {
            telegramStatus.textContent = 'Telegram settings saved/updated — Comaplin aur Startk Bet ki nayi complaints par notification jayegi.';
        }).catch(function () {
            telegramStatus.textContent = 'Save failed — function setup ya network check karein.';
        }).finally(function () {
            saveTelegram.disabled = false;
        });
    });

    if (window.addEventListener) {
        window.addEventListener('beforeinstallprompt', function (event) {
            event.preventDefault();
            deferredInstallPrompt = event;
            installStatus.textContent = 'Admin app install karne ke liye taiyar hai.';
        });
        window.addEventListener('appinstalled', function () {
            deferredInstallPrompt = null;
            installStatus.textContent = 'Admin app install ho gayi.';
        });
    }

    installAppBtn.addEventListener('click', function () {
        if (!deferredInstallPrompt) {
            installStatus.textContent = 'Browser menu → Add to Home Screen / Install app choose karein.';
            return;
        }
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function (choice) {
            installStatus.textContent = choice.outcome === 'accepted' ? 'Installing Admin app...' : 'Browser menu se bhi install kar sakte hain.';
            deferredInstallPrompt = null;
        }).catch(function () {
            installStatus.textContent = 'Install prompt khul nahi paya — browser menu use karein.';
        });
    });

    function loadSettings() {
        var comaplinSettings = {}, startkSettings = {};
        try { comaplinSettings = JSON.parse(localStorage.getItem(settingsKey('comaplin'))) || {}; } catch (e) { comaplinSettings = {}; }
        try { startkSettings = JSON.parse(localStorage.getItem(settingsKey('startk'))) || {}; } catch (e) { startkSettings = {}; }
        supportWhatsapp.value = comaplinSettings.number || '';
        supportWhatsappStartk.value = startkSettings.number || '';
        var db = firebaseDb();
        if (!db) return;
        ['comaplin', 'startk'].forEach(function (key) {
            db.collection('settings').doc(whatsappDocument(key)).get().then(function (docSnap) {
                var input = key === 'startk' ? supportWhatsappStartk : supportWhatsapp;
                if (docSnap.exists && docSnap.data().number) input.value = docSnap.data().number;
            }).catch(function (err) { console.error('WhatsApp settings read failed:', err); });
        });
    }

    function renderMode() {
        var mode = crbMode();
        var reason = crbModeReason();
        if (mode === 'firestore') {
            modeText.textContent = 'Firestore';
            modePill.className = 'status-pill ok';
            modeHelp.textContent = 'Comaplin + Startk Bet · complaints + startk_complaints';
        } else {
            modeText.textContent = 'Local Storage';
            modePill.className = 'status-pill warn';
            modeHelp.textContent = reason === 'sdk' ? 'Firebase unavailable — local storage for both projects' : 'Local browser storage · both projects';
        }
        dataHelp.textContent = 'Comaplin + Startk Bet complaints & JSON backup.';
        updateBadge();
    }

    function refreshCount() {
        crbGetAllComplaints(function (list) {
            var n = list.length;
            storedCount.textContent = n + (n === 1 ? ' complaint stored' : ' complaints stored');
        });
    }

    saveContact.addEventListener('click', function () {
        var values = {
            comaplin: supportWhatsapp.value.replace(/\D/g, ''),
            startk: supportWhatsappStartk.value.replace(/\D/g, '')
        };
        try {
            localStorage.setItem(settingsKey('comaplin'), JSON.stringify({ number: values.comaplin }));
            localStorage.setItem(settingsKey('startk'), JSON.stringify({ number: values.startk }));
        } catch (e) {
            alert('Could not save local settings.');
            return;
        }
        var db = firebaseDb();
        if (!db) {
            showToast('WhatsApp numbers saved in this browser');
            return;
        }
        saveContact.disabled = true;
        setButtonLabel(saveContact, 'Saving...');
        Promise.all(['comaplin', 'startk'].map(function (key) {
            return db.collection('settings').doc(whatsappDocument(key)).set({
                number: values[key],
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        })).then(function () {
            showToast('WhatsApp numbers saved');
        }).catch(function (err) {
            console.error('WhatsApp settings save failed:', err);
            showToast('Save failed — local copies saved');
        }).finally(function () {
            saveContact.disabled = false;
            setButtonLabel(saveContact, 'Save WhatsApp Settings');
        });
    });

    exportBtn.addEventListener('click', function () {
        crbGetAllComplaints(function (data) {
            if (!data.length) {
                alert('There are no complaints to export.');
                return;
            }
            var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            var d = new Date();
            a.href = url;
            a.download = 'combined-complaints-' + d.getFullYear() + '-' +
                String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast('Exported ' + data.length + ' complaints');
        });
    });

    /* ==========================================================
       PIN LOCK — first-time setup, auto-unlock and config relock
       ========================================================== */
    function pinFingerprint(pin) {
        var hash = 2166136261;
        var text = 'crb-admin-pin-v1:' + pin;
        for (var i = 0; i < text.length; i++) {
            hash ^= text.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return (hash >>> 0).toString(16).padStart(8, '0');
    }

    function rawConfigPin() {
        var config = window.CRB_ADMIN_PIN_CONFIG || {};
        return config.pin === undefined || config.pin === null ? '' : String(config.pin).trim();
    }

    function validPin(pin) { return /^\d{6}$/.test(pin); }
    function usableConfigPin(pin) { return validPin(pin) && pin !== '000000'; }

    function configuredPin() {
        var raw = rawConfigPin();
        if (usableConfigPin(raw)) return raw;
        return runtimePin;
    }

    function storedPin() {
        try { return localStorage.getItem(PIN_STORAGE_KEY) || ''; } catch (e) { return ''; }
    }

    function unlockedBefore() {
        try { return localStorage.getItem(PIN_UNLOCK_KEY) === '1'; } catch (e) { return false; }
    }

    function savePinState(pin, unlocked) {
        try {
            localStorage.setItem(PIN_STORAGE_KEY, pinFingerprint(pin));
            if (unlocked) localStorage.setItem(PIN_UNLOCK_KEY, '1');
            else localStorage.removeItem(PIN_UNLOCK_KEY);
        } catch (e) { /* session unlock only */ }
    }

    function setPinLocked(locked, message) {
        pinLock.hidden = !locked;
        if (locked) {
            document.body.classList.add('pin-locked');
            pinStatus.className = 'pin-status';
            pinStatus.textContent = message || '';
            if (pinInput.focus) setTimeout(function () { pinInput.focus(); }, 0);
        } else {
            document.body.classList.remove('pin-locked');
            pinInput.value = '';
            pinConfirmInput.value = '';
            pinStatus.textContent = '';
        }
    }

    function showPinSetup() {
        pinMode = 'setup';
        pinTitle.textContent = 'Set Admin PIN';
        pinDescription.textContent = 'Choose a new 6-digit PIN';
        pinSubmitLabel.textContent = 'Set PIN';
        pinInput.placeholder = 'New 6-digit PIN';
        pinConfirmInput.placeholder = 'Confirm 6-digit PIN';
        pinConfirmInput.hidden = false;
        pinUnlockBtn.disabled = false;
        pinInput.value = '';
        pinConfirmInput.value = '';
        setPinLocked(true, 'Apna 6-digit PIN set karein.');
    }

    function showPinUnlock(message, changed) {
        pinMode = changed ? 'change' : 'unlock';
        pinTitle.textContent = 'Admin Lock';
        pinDescription.textContent = changed ? 'PIN changed. Enter the new 6-digit PIN' : 'Enter your 6-digit PIN';
        pinSubmitLabel.textContent = 'Unlock';
        pinInput.placeholder = '6-digit PIN';
        pinConfirmInput.placeholder = '';
        pinConfirmInput.hidden = true;
        pinUnlockBtn.disabled = false;
        pinInput.value = '';
        pinConfirmInput.value = '';
        setPinLocked(true, message || '');
    }

    function initPinLock() {
        lastConfigRaw = rawConfigPin();
        var configured = configuredPin();
        var stored = storedPin();
        if (!validPin(configured)) {
            if (!stored) {
                showPinSetup();
            } else if (unlockedBefore()) {
                setPinLocked(false);
            } else {
                showPinUnlock('Enter your 6-digit PIN');
            }
            return;
        }
        var fingerprint = pinFingerprint(configured);
        if (stored && stored !== fingerprint) {
            showPinUnlock('PIN changed. Enter the new 6-digit PIN.', true);
            return;
        }
        if (stored === fingerprint && unlockedBefore()) {
            setPinLocked(false);
            return;
        }
        showPinUnlock(stored ? 'Enter your 6-digit PIN' : 'Enter the 6-digit PIN from pin-config.js');
    }

    pinInput.addEventListener('input', function () {
        this.value = this.value.replace(/\D/g, '').slice(0, 6);
        pinStatus.textContent = '';
    });
    pinConfirmInput.addEventListener('input', function () {
        this.value = this.value.replace(/\D/g, '').slice(0, 6);
        pinStatus.textContent = '';
    });

    pinForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var entered = pinInput.value.trim();
        if (pinMode === 'setup') {
            var confirmation = pinConfirmInput.value.trim();
            if (!validPin(entered)) {
                pinStatus.textContent = 'Enter a 6-digit PIN';
                return;
            }
            if (entered === '000000') {
                pinStatus.textContent = 'Please choose a different PIN than the old default';
                return;
            }
            if (!validPin(confirmation) || entered !== confirmation) {
                pinStatus.textContent = 'PINs do not match';
                return;
            }
            runtimePin = entered;
            savePinState(entered, true);
            setPinLocked(false);
            return;
        }
        if (!validPin(entered)) {
            pinStatus.textContent = 'Enter 6-digit PIN';
            return;
        }
        var configured = configuredPin();
        if (validPin(configured)) {
            if (entered !== configured) {
                pinStatus.textContent = 'Incorrect PIN';
                pinInput.select();
                return;
            }
            runtimePin = '';
            savePinState(configured, true);
            setPinLocked(false);
            return;
        }
        var stored = storedPin();
        if (!stored) {
            showPinSetup();
            return;
        }
        if (pinFingerprint(entered) !== stored) {
            pinStatus.textContent = 'Incorrect PIN';
            pinInput.select();
            return;
        }
        runtimePin = entered;
        savePinState(entered, true);
        setPinLocked(false);
    });

    /* Detect pin-config.js changes without waiting for a manual reload. */
    function checkPinConfig() {
        if (typeof fetch !== 'function' || !location || location.protocol === 'file:') return;
        fetch('../js/pin-config.js?check=' + Date.now(), { cache: 'no-store' })
            .then(function (response) { return response.ok ? response.text() : null; })
            .then(function (text) {
                if (text === null) return;
                // Ignore documentation examples in comments; parse only executable config.
                var executable = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
                var match = executable.match(/pin\s*:\s*['"](\d{6})['"]/);
                var nextRaw = match ? match[1] : '';
                if (nextRaw === lastConfigRaw) return;
                lastConfigRaw = nextRaw;
                // Use the fetched value for this lock attempt as well as the next reload.
                if (window.CRB_ADMIN_PIN_CONFIG) window.CRB_ADMIN_PIN_CONFIG.pin = nextRaw;
                runtimePin = '';
                var next = usableConfigPin(nextRaw) ? nextRaw : '';
                if (next) showPinUnlock('PIN changed. Enter the new 6-digit PIN.', true);
                else showPinUnlock('PIN configuration changed. Enter your saved PIN or set a new one.', true);
            })
            .catch(function () { /* offline: keep the current lock state */ });
    }
    window.crbCheckPinConfig = checkPinConfig;
    setInterval(checkPinConfig, 30000);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) checkPinConfig();
    });

    /* ==========================================================
       APP START + BOOT
       ========================================================== */
    function startApp() {
        updateBadge();
        goPage('home');
        renderMode();
        loadSettings();
        refreshCount();
        watchCombined();
    }

    function boot() {
        showApp();
        initPinLock();
    }

    boot();
})();
