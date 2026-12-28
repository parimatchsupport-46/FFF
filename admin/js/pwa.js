(function () {
    var secureContext = typeof location !== 'undefined' && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    if ('serviceWorker' in navigator && secureContext) {
        var register = function () {
            navigator.serviceWorker.register('../sw.js').catch(function (error) {
                console.error('Service worker registration failed:', error.message);
            });
        };
        if (window.addEventListener) window.addEventListener('load', register);
        else register();
    }
})();
