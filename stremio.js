(function () {
    'use strict';

    // Prevent duplicate plugin initialization
    if (window.lampa_stremio_plugin) return;
    window.lampa_stremio_plugin = true;

    // Minimalist official Stremio SVG icon (inherits current text color)
    var STREMIO_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M12 0a1.2 1.2 0 0 0-.85.354L.353 11.15c-.47.47-.47 1.227 0 1.697l10.797 10.8a1.2 1.2 0 0 0 1.7 0l10.797-10.8c.47-.47.47-1.226 0-1.696L12.85.354A1.2 1.2 0 0 0 12 0m-1.674 7.586h.002a.2.2 0 0 1 .129.04l5.729 4.214a.2.2 0 0 1 0 .323l-5.73 4.213a.2.2 0 0 1-.317-.16v-8.43a.2.2 0 0 1 .187-.2"/>' +
        '</svg>';

    var STREMIO_PACKAGE = 'com.stremio.one';

    /**
     * Register UI translations for uk, ru, and en.
     */
    function addTranslations() {
        if (!window.Lampa || !Lampa.Lang || typeof Lampa.Lang.add !== 'function') return;

        Lampa.Lang.add({
            stremio_title: {
                uk: 'Stremio',
                ru: 'Stremio',
                en: 'Stremio'
            },
            stremio_open: {
                uk: 'Відкрити у Stremio',
                ru: 'Открыть в Stremio',
                en: 'Open in Stremio'
            },
            stremio_launching: {
                uk: 'Запуск Stremio...',
                ru: 'Запуск Stremio...',
                en: 'Launching Stremio...'
            },
            stremio_error_no_data: {
                uk: 'Немає даних для відкриття у Stremio',
                ru: 'Нет данных для открытия в Stremio',
                en: 'No media data available to open in Stremio'
            },
            stremio_error_launch: {
                uk: 'Не вдалося запустити Stremio. Перевірте, чи встановлено додаток.',
                ru: 'Не удалось запустить Stremio. Проверьте, установлено ли приложение.',
                en: 'Failed to launch Stremio. Make sure the app is installed.'
            },
            stremio_error_webview: {
                uk: 'WebView Lampa заблокував зовнішнє посилання Stremio. Оновіть Lampa APK або дозвольте intent-переходи.',
                ru: 'WebView Lampa заблокировал внешнюю ссылку Stremio. Обновите Lampa APK или разрешите intent-переходы.',
                en: 'Lampa WebView blocked the external Stremio link. Update Lampa APK or enable intent handling.'
            }
        });
    }

    /**
     * Safe translation helper with English fallback.
     */
    function t(key, fallback) {
        if (window.Lampa && Lampa.Lang && typeof Lampa.Lang.translate === 'function') {
            var translated = Lampa.Lang.translate(key);
            if (translated && translated !== key) return translated;
        }
        return fallback;
    }

    /**
     * Show a toast notification using Lampa.Noty.
     */
    function notify(message) {
        if (window.Lampa && Lampa.Noty && typeof Lampa.Noty.show === 'function') {
            Lampa.Noty.show(message);
        }
    }

    /**
     * Determine Stremio content type ('series' or 'movie') from Lampa card data.
     */
    function resolveMediaType(movie) {
        if (movie.number_of_seasons || movie.first_air_date || (movie.name && !movie.title)) {
            return 'series';
        }
        return 'movie';
    }

    /**
     * Extract IMDb ID from card metadata or nested external_ids object.
     */
    function resolveImdbId(movie) {
        var imdbId = '';

        if (typeof movie.imdb_id === 'string' && movie.imdb_id) {
            imdbId = movie.imdb_id;
        } else if (movie.id && movie.external_ids && typeof movie.external_ids.imdb_id === 'string' && movie.external_ids.imdb_id) {
            imdbId = movie.external_ids.imdb_id;
        }

        return imdbId.replace(/^\s+|\s+$/g, '');
    }

    /**
     * Build a Stremio deep link using IMDb ID when available, or title search as fallback.
     */
    function buildStremioUrl(movie) {
        if (!movie) return '';

        var mediaType = resolveMediaType(movie);
        var imdbId = resolveImdbId(movie);

        if (imdbId) {
            return 'stremio:///detail/' + encodeURIComponent(mediaType) + '/' + encodeURIComponent(imdbId);
        }

        var rawQuery = movie.original_title || movie.title || movie.name || movie.original_name || '';
        var query = typeof rawQuery === 'string' ? rawQuery.replace(/^\s+|\s+$/g, '') : '';
        if (!query) return '';

        return 'stremio:///search?search=' + encodeURIComponent(query);
    }

    /**
     * Convert a stremio:/// deep link into an Android intent:// URI targeting com.stremio.one.
     */
    function buildAndroidIntentUrl(stremioUrl) {
        if (stremioUrl.indexOf('stremio://') === 0) {
            return 'intent://' + stremioUrl.slice('stremio://'.length) +
                '#Intent;scheme=stremio;package=' + STREMIO_PACKAGE + ';end';
        }
        return stremioUrl;
    }

    /**
     * Check whether Lampa is running inside a native Android APK WebView wrapper.
     */
    function hasAndroidWrapper() {
        return (typeof Android !== 'undefined' && Android !== null) ||
            (typeof AndroidJS !== 'undefined' && AndroidJS !== null);
    }

    /**
     * Trigger external URL via native Android bridge if present.
     * Returns the bridge method name invoked, or empty string if none succeeded.
     */
    function tryAndroidBridge(url) {
        var bridgeMethods = [
            { host: typeof Android !== 'undefined' ? Android : null, method: 'openLink' },
            { host: typeof AndroidJS !== 'undefined' ? AndroidJS : null, method: 'openLink' },
            { host: typeof AndroidJS !== 'undefined' ? AndroidJS : null, method: 'openUrl' },
            { host: typeof AndroidJS !== 'undefined' ? AndroidJS : null, method: 'openExternal' },
            { host: typeof AndroidJS !== 'undefined' ? AndroidJS : null, method: 'openBrowser' }
        ];

        for (var i = 0; i < bridgeMethods.length; i++) {
            var entry = bridgeMethods[i];
            if (entry.host && typeof entry.host[entry.method] === 'function') {
                try {
                    entry.host[entry.method](url);
                    return entry.method;
                } catch (err) {
                    // Try next available bridge method
                }
            }
        }
        return '';
    }

    /**
     * Trigger a custom URL inside a hidden iframe so WebView never navigates
     * the main Lampa frame to net::ERR_UNKNOWN_URL_SCHEME if unhandled.
     */
    function triggerHiddenIframe(url) {
        if (!document || !document.body || typeof document.createElement !== 'function') {
            return null;
        }

        var iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.setAttribute('aria-hidden', 'true');
        iframe.src = url;
        document.body.appendChild(iframe);
        return iframe;
    }

    /**
     * Launch Stremio on Android without risking a main-frame net::ERR_UNKNOWN_URL_SCHEME crash.
     */
    function openOnAndroid(stremioUrl, intentUrl) {
        // 1. Native Android APK bridge (never triggers WebView URL navigation)
        var usedMethod = tryAndroidBridge(stremioUrl);
        if (usedMethod && usedMethod !== 'openBrowser') return;

        // 2. Standard Android browser (no APK wrapper): navigate directly to intent://
        if (!hasAndroidWrapper()) {
            try {
                window.location.href = intentUrl;
            } catch (browserErr) {
                notify(t('stremio_error_launch', 'Failed to launch Stremio. Make sure the app is installed.'));
            }
            return;
        }

        // 3. Inside Android APK WebView: probe via hidden iframes (after a short grace delay
        //    if openBrowser was invoked) so an unsupported scheme cannot replace Lampa with ERR_UNKNOWN_URL_SCHEME.
        var settled = false;
        var iframes = [];
        var initialDelay = usedMethod === 'openBrowser' ? 400 : 0;
        var startTimer = null;
        var stepTimer = null;
        var finishTimer = null;

        function removeIframes() {
            for (var i = 0; i < iframes.length; i++) {
                var frame = iframes[i];
                if (frame && frame.parentNode) {
                    frame.parentNode.removeChild(frame);
                }
            }
            iframes = [];
        }

        function cleanup() {
            settled = true;
            if (startTimer) {
                clearTimeout(startTimer);
                startTimer = null;
            }
            if (stepTimer) {
                clearTimeout(stepTimer);
                stepTimer = null;
            }
            if (finishTimer) {
                clearTimeout(finishTimer);
                finishTimer = null;
            }
            window.removeEventListener('blur', onAppLeave);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            removeIframes();
        }

        function onAppLeave() {
            cleanup();
        }

        function onVisibilityChange() {
            if (document.hidden) {
                cleanup();
            }
        }

        function startIframeFallback() {
            if (settled || document.hidden) {
                cleanup();
                return;
            }

            var intentFrame = triggerHiddenIframe(intentUrl);
            if (intentFrame) iframes.push(intentFrame);

            stepTimer = setTimeout(function () {
                if (settled || document.hidden) {
                    cleanup();
                    return;
                }
                var schemeFrame = triggerHiddenIframe(stremioUrl);
                if (schemeFrame) iframes.push(schemeFrame);
            }, 350);

            finishTimer = setTimeout(function () {
                if (settled || document.hidden) {
                    cleanup();
                    return;
                }
                cleanup();
                notify(t(
                    'stremio_error_webview',
                    'Lampa WebView blocked the external Stremio link. Update Lampa APK or enable intent handling.'
                ));
            }, 1200);
        }

        window.addEventListener('blur', onAppLeave);
        document.addEventListener('visibilitychange', onVisibilityChange);

        if (initialDelay > 0) {
            startTimer = setTimeout(startIframeFallback, initialDelay);
        } else {
            startIframeFallback();
        }
    }

    /**
     * Launch Stremio with the constructed deep link according to the current platform.
     */
    function openInStremio(movie) {
        var stremioUrl = buildStremioUrl(movie);

        if (!stremioUrl) {
            notify(t('stremio_error_no_data', 'No media data available to open in Stremio'));
            return;
        }

        notify(t('stremio_launching', 'Launching Stremio...'));

        var isAndroid = window.Lampa && Lampa.Platform && typeof Lampa.Platform.is === 'function'
            ? Lampa.Platform.is('android')
            : false;

        if (isAndroid) {
            openOnAndroid(stremioUrl, buildAndroidIntentUrl(stremioUrl));
            return;
        }

        // Standard Web / Desktop handling
        try {
            var opened = window.open(stremioUrl, '_blank');
            if (!opened) {
                window.location.href = stremioUrl;
            }
        } catch (err) {
            try {
                window.location.href = stremioUrl;
            } catch (fallbackErr) {
                notify(t('stremio_error_launch', 'Failed to launch Stremio. Make sure the app is installed.'));
            }
        }
    }

    /**
     * Create the native Lampa card button element with remote-control support.
     */
    function createStremioButton(movie) {
        var label = t('stremio_open', 'Open in Stremio');
        var subtitle = t('stremio_title', 'Stremio');

        // Using view--online + data-subtitle integrates with Lampa's "Watch -> Source" picker
        var button = $(
            '<div class="full-start__button selector view--online view--stremio" data-subtitle="' + subtitle + '">' +
                STREMIO_ICON +
                '<span>' + label + '</span>' +
            '</div>'
        );

        button.on('hover:enter', function () {
            openInStremio(movie);
        });

        return button;
    }

    /**
     * Insert the Stremio button into the card button container in a natural position.
     */
    function insertButton(container, button) {
        var sourceButtons = container.find('.view--online, .view--torrent');
        if (sourceButtons.length) {
            sourceButtons.last().after(button);
            return;
        }

        var playButton = container.find('.button--play');
        if (playButton.length) {
            playButton.after(button);
            return;
        }

        container.append(button);
    }

    /**
     * Refresh Lampa's remote focus collection only if full_start controller is currently active.
     */
    function refreshFullStartController() {
        if (!window.Lampa || !Lampa.Controller || typeof Lampa.Controller.enabled !== 'function') return;

        var active = Lampa.Controller.enabled();
        if (active && active.name === 'full_start' && typeof Lampa.Controller.toggle === 'function') {
            Lampa.Controller.toggle('full_start');
        }
    }

    /**
     * Subscribe to full card rendering events and inject the Stremio button/source.
     */
    function attachFullCardListener() {
        Lampa.Listener.follow('full', function (e) {
            if (!e || e.type !== 'complite') return;

            var movie = e.data && e.data.movie ? e.data.movie : null;
            var render = e.object && e.object.activity && typeof e.object.activity.render === 'function'
                ? e.object.activity.render()
                : null;

            if (!movie || !render || !render.length) return;

            // Prefer modern container with fallback to legacy container
            var container = render.find('.full-start-new__buttons');
            if (!container.length) {
                container = render.find('.full-start__buttons');
            }
            if (!container.length) return;

            // Avoid adding duplicate buttons on re-renders
            if (container.find('.view--stremio').length) return;

            var button = createStremioButton(movie);
            insertButton(container, button);
            refreshFullStartController();
        });
    }

    /**
     * Plugin entry point.
     */
    function initPlugin() {
        addTranslations();
        attachFullCardListener();
    }

    // Initialize immediately if Lampa is ready, otherwise wait for 'app' ready event
    if (window.appready) {
        initPlugin();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (e) {
            if (e && e.type === 'ready') {
                initPlugin();
            }
        });
    }
})();
