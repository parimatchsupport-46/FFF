/* ==========================================================
   FIREBASE INIT — SDK load + config check + init
   ----------------------------------------------------------
   Sets: window.crbFirebase = { enabled, db, reason }
   ========================================================== */
(function () {
    var cfg = window.FIREBASE_CONFIG || {};

    var filled =
        cfg.apiKey && cfg.apiKey.length > 15 &&
        cfg.projectId && cfg.projectId.length > 0 &&
        cfg.appId && cfg.appId.length > 5 &&
        cfg.apiKey.indexOf('PASTE') === -1;

    if (typeof firebase === 'undefined' || !firebase.initializeApp) {
        window.crbFirebase = { enabled: false, reason: 'sdk' };
        return;
    }

    if (!filled) {
        window.crbFirebase = { enabled: false, reason: 'config' };
        return;
    }

    try {
        if (!firebase.apps || !firebase.apps.length) {
            firebase.initializeApp(cfg);
        }

        var db = firebase.firestore();

        window.crbFirebase = {
            enabled: true,
            db: db,
            reason: 'ok'
        };
    } catch (e) {
        window.crbFirebase = { enabled: false, reason: 'init', error: e.message };
    }
})();
