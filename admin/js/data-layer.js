/* ==========================================================
   DATA LAYER — Firestore with project-scoped local fallback
   ========================================================== */
(function () {

    var PROJECTS = {
        comaplin: {
            key: 'comaplin',
            name: 'Comaplin',
            collection: 'complaints',
            localKey: 'crorebet_complaints_v1',
            logo: '../mixed/assets/crorebet-logo.png'
        },
        startk: {
            key: 'startk',
            name: 'Startk Bet',
            collection: 'startk_complaints',
            localKey: 'startk_bet_complaints_v1',
            logo: '../mixed/assets/startk-bet-logo.png'
        }
    };
    var PROJECT_KEY_STORAGE = 'crb_admin_project_v1';

    function fb() {
        return (window.crbFirebase && window.crbFirebase.enabled) ? window.crbFirebase : null;
    }

    function projectFor(key) {
        return PROJECTS[key] || PROJECTS.comaplin;
    }

    function currentKey() {
        var key = window.crbAdminProjectKey;
        if (!PROJECTS[key]) {
            try { key = localStorage.getItem(PROJECT_KEY_STORAGE); } catch (e) { key = ''; }
        }
        return PROJECTS[key] ? key : 'comaplin';
    }

    function resolveKey(key) {
        return PROJECTS[key] ? key : currentKey();
    }

    window.crbProjects = PROJECTS;
    window.crbProjectFor = projectFor;
    window.crbCurrentProjectKey = currentKey;
    window.crbMode = function () { return fb() ? 'firestore' : 'local'; };
    window.crbModeReason = function () {
        return (window.crbFirebase && window.crbFirebase.reason) || 'none';
    };

    function args(key, cb) {
        if (typeof key === 'function') {
            cb = key;
            key = currentKey();
        }
        return { key: resolveKey(key), cb: cb };
    }

    /* ---------- LOCAL STORAGE (one isolated list per project) ---------- */
    function lsGet(key) {
        var project = projectFor(key);
        try { return JSON.parse(localStorage.getItem(project.localKey)) || []; }
        catch (e) { return []; }
    }

    function lsSave(key, list) {
        var project = projectFor(key);
        try {
            localStorage.setItem(project.localKey, JSON.stringify(list));
            return true;
        } catch (e) {
            alert('Storage is full. Please clear old complaints.');
            return false;
        }
    }

    function collectionFor(key) {
        return fb().db.collection(projectFor(key).collection);
    }

    /* ---------- ADD (kept for compatibility; forms use Firestore directly) ---------- */
    window.crbAddComplaint = function (complaint, cb, key) {
        key = resolveKey(key);
        var project = projectFor(key);
        complaint.createdAt = complaint.createdAt || new Date().toISOString();
        complaint.status = complaint.status || 'new';
        complaint.projectKey = project.key;
        complaint.project = project.key;
        complaint.projectName = project.name;

        if (fb()) {
            var payload = Object.assign({}, complaint);
            delete payload.id;
            payload.createdAtServer = firebase.firestore.FieldValue.serverTimestamp();
            collectionFor(key).add(payload)
                .then(function (ref) {
                    if (cb) cb({ ok: true, mode: 'firestore', id: ref.id });
                })
                .catch(function (err) {
                    console.error('Firestore add failed:', err);
                    var list = lsGet(key);
                    list.unshift(complaint);
                    lsSave(key, list);
                    if (cb) cb({ ok: true, mode: 'local-fallback', error: err.message });
                });
            return;
        }

        var list = lsGet(key);
        list.unshift(complaint);
        var ok = lsSave(key, list);
        if (cb) cb({ ok: ok, mode: 'local' });
    };

    /* ---------- NORMALIZE OLD + NEW COMPLAINT FORMATS ---------- */
    function dateValue(value) {
        if (!value) return '';
        try {
            if (value.toDate) return value.toDate().toISOString();
            if (typeof value.seconds === 'number') return new Date(value.seconds * 1000).toISOString();
            var parsed = new Date(value);
            if (!isNaN(parsed)) return parsed.toISOString();
        } catch (e) { /* use the fallback below */ }
        return '';
    }

    function imageValue(value) {
        if (!value) return '';
        var v = String(value);
        if (v.indexOf('data:image') === 0 || v.indexOf('http://') === 0 || v.indexOf('https://') === 0 || v.indexOf('blob:') === 0) return v;
        return 'data:image/jpeg;base64,' + v;
    }

    function normalizeComplaint(d, id, key) {
        d = d || {};
        var project = projectFor(key);
        var rawType = String(d.type || d.problemType || '').toLowerCase();
        var type = 'Account Problem';
        if (rawType.indexOf('deposit') !== -1) type = 'Deposit';
        else if (rawType.indexOf('withdrawal') !== -1) type = 'Withdrawal';

        var result = Object.assign({}, d);
        result.id = id || d.id || '';
        result.ref = d.ref || d.complaintId || id || d.code || d.uid || '—';
        result.userName = d.userName || d.name || '';
        result.type = type;
        result.code = d.code || d.uid || '';
        result.problem = d.problem || d.problemStatus || d.problemType || '';
        result.description = d.description || '';
        result.imageThumb = imageValue(d.imageThumb || d.image);
        result.imageName = d.imageName || (d.image ? 'Uploaded screenshot' : '');
        result.createdAt = dateValue(d.timestamp) || dateValue(d.createdAtServer) || dateValue(d.createdAt) || new Date().toISOString();
        result.status = d.status || d.problemStatus || 'new';
        // Collection membership is authoritative; never trust a record's project label.
        result.projectKey = project.key;
        result.project = project.key;
        result.projectName = project.name;
        result.projectLogo = project.logo;
        delete result.createdAtServer;
        return result;
    }

    function snapItems(snap, key) {
        var items = [];
        snap.forEach(function (doc) {
            items.push(normalizeComplaint(doc.data(), doc.id, key));
        });
        items.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
        return items;
    }

    function localId(d, i) {
        d = d || {};
        return d.id || d.localId || ('local-' + (d.ref || d.createdAt || d.timestamp || i));
    }

    function localComplaints(key) {
        return lsGet(key).map(function (d, i) {
            return normalizeComplaint(d, localId(d, i), key);
        });
    }

    /* ---------- GET ---------- */
    window.crbGetComplaints = function (key, cb) {
        var a = args(key, cb);
        key = a.key; cb = a.cb;
        if (fb()) {
            collectionFor(key).get()
                .then(function (snap) {
                    if (cb) cb(snapItems(snap, key), 'firestore');
                })
                .catch(function (err) {
                    console.error('Firestore read failed:', err);
                    if (cb) cb(localComplaints(key), 'local-fallback', err.message);
                });
            return;
        }
        if (cb) cb(localComplaints(key), 'local');
    };

    /* ---------- REAL-TIME LIST ---------- */
    window.crbWatchComplaints = function (key, cb) {
        var a = args(key, cb);
        key = a.key; cb = a.cb;
        if (fb()) {
            return collectionFor(key).onSnapshot(function (snap) {
                if (cb) cb(snapItems(snap, key), 'firestore');
            }, function (err) {
                console.error('Firestore subscription failed:', err);
                if (cb) cb(localComplaints(key), 'local-fallback', err.message);
            });
        }
        if (cb) cb(localComplaints(key), 'local');
        return function () {};
    };

    /* ---------- COMBINED COMPLAINTS (both projects, no switch) ---------- */
    function sortCombined(items) {
        items.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
        return items;
    }

    function combinedMode(modes, errors) {
        if (errors.length) return 'local-fallback';
        var localOnly = modes.every(function (mode) { return mode === 'local'; });
        return localOnly ? 'local' : 'firestore';
    }

    window.crbGetAllComplaints = function (cb) {
        var requests = ['comaplin', 'startk'].map(function (key) {
            return new Promise(function (resolve) {
                window.crbGetComplaints(key, function (items, mode, err) {
                    resolve({ key: key, items: items || [], mode: mode, error: err || '' });
                });
            });
        });
        Promise.all(requests).then(function (results) {
            var items = [], modes = [], errors = [];
            results.forEach(function (result) {
                items = items.concat(result.items);
                modes.push(result.mode);
                if (result.error) errors.push(result.error);
            });
            if (cb) cb(sortCombined(items), combinedMode(modes, errors), errors.join('; ') || undefined);
        }).catch(function (err) {
            if (cb) cb([], 'local', err.message || String(err));
        });
    };

    window.crbWatchAllComplaints = function (cb) {
        var latest = { comaplin: [], startk: [] };
        var modes = { comaplin: 'local', startk: 'local' };
        var errors = { comaplin: '', startk: '' };
        var active = true;

        function emit() {
            if (!active) return;
            var items = latest.comaplin.concat(latest.startk);
            var errorList = [errors.comaplin, errors.startk].filter(Boolean);
            if (cb) cb(sortCombined(items), combinedMode([modes.comaplin, modes.startk], errorList), errorList.join('; ') || undefined);
        }

        var unsubscribes = ['comaplin', 'startk'].map(function (key) {
            return window.crbWatchComplaints(key, function (items, mode, err) {
                latest[key] = items || [];
                modes[key] = mode;
                errors[key] = err || '';
                emit();
            });
        });

        return function () {
            active = false;
            unsubscribes.forEach(function (unsubscribe) {
                if (typeof unsubscribe === 'function') unsubscribe();
            });
        };
    };

    /* ---------- STATS ---------- */
    window.crbGetStats = function (key, cb) {
        var a = args(key, cb);
        window.crbGetComplaints(a.key, function (list, mode) {
            var todayCount = list.filter(function (c) {
                return window.crbIsToday(c.createdAt);
            }).length;
            if (a.cb) a.cb({ total: list.length, today: todayCount }, mode);
        });
    };

    /* ---------- CLEAR (project scoped) ---------- */
    window.crbClearComplaints = function (key, cb) {
        var a = args(key, cb);
        key = a.key; cb = a.cb;
        if (fb()) {
            collectionFor(key).get().then(function (snap) {
                var batch = fb().db.batch();
                snap.forEach(function (doc) { batch.delete(doc.ref); });
                return batch.commit();
            }).then(function () {
                if (cb) cb({ ok: true, mode: 'firestore' });
            }).catch(function (err) {
                if (cb) cb({ ok: false, error: err.message });
            });
            return;
        }
        try { localStorage.removeItem(projectFor(key).localKey); } catch (e) { /* ignore */ }
        if (cb) cb({ ok: true, mode: 'local' });
    };

    /* ---------- DELETE ONE COMPLAINT (project scoped) ---------- */
    window.crbDeleteComplaint = function (id, cb, key) {
        key = resolveKey(key);
        if (!id) {
            if (cb) cb({ ok: false, error: 'Complaint ID is missing' });
            return;
        }

        if (fb()) {
            collectionFor(key).doc(id).delete()
                .then(function () {
                    if (cb) cb({ ok: true, mode: 'firestore', id: id });
                })
                .catch(function (err) {
                    console.error('Firestore delete failed:', err);
                    if (cb) cb({ ok: false, error: err.message });
                });
            return;
        }

        var list = lsGet(key);
        var found = false;
        var remaining = list.filter(function (d, i) {
            if (localId(d, i) === id) {
                found = true;
                return false;
            }
            return true;
        });
        if (!found) {
            if (cb) cb({ ok: false, error: 'Complaint not found in local storage' });
            return;
        }
        var ok = lsSave(key, remaining);
        if (cb) cb({ ok: ok, mode: 'local', id: id });
    };

    /* ---------- HELPERS ---------- */
    window.crbImageThumb = function (file, cb) {
        if (!file) return cb(null);
        try {
            var img = new Image();
            var url = URL.createObjectURL(file);
            img.onload = function () {
                var max = 480;
                var w = img.width, h = img.height;
                if (w > max || h > max) {
                    var ratio = Math.min(max / w, max / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                var canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                var data = null;
                try { data = canvas.toDataURL('image/jpeg', 0.72); } catch (e) { data = null; }
                URL.revokeObjectURL(url);
                cb(data);
            };
            img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
            img.src = url;
        } catch (e) { cb(null); }
    };

    window.crbFormatDate = function (iso) {
        var d = new Date(iso);
        if (isNaN(d)) return '—';
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        var h = d.getHours();
        var ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        var m = String(d.getMinutes()).padStart(2, '0');
        return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() + ', ' + h + ':' + m + ' ' + ampm;
    };

    window.crbIsToday = function (iso) {
        var d = new Date(iso);
        var n = new Date();
        return d.getFullYear() === n.getFullYear() &&
               d.getMonth() === n.getMonth() &&
               d.getDate() === n.getDate();
    };

    window.crbEscape = function (s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };
})();
