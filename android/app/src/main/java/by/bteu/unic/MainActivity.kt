package by.bteu.unic

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import by.bteu.unic.widget.ScheduleWidgetProvider
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.roundToInt

class MainActivity : ComponentActivity() {

    companion object {
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val ENTRY_URL = "https://$ASSET_HOST/index.html"
        private const val WORKER_BASE_URL = "https://unic.firws.workers.dev"
        private const val PREFS_NAME = "unic_android_shell"
        private const val PREF_SCHEDULE_ETAG = "schedule_etag"
        private const val CACHED_SCHEDULE_FILE = "schedule.json"
        private const val PREF_WIDGET_GROUP = "widget_group_name"
        private const val PREF_WIDGET_LANG = "widget_language"
        private const val PREF_WIDGET_OVERRIDES = "widget_overrides_json"
        private const val BRIDGE_NAME = "AndroidUnic"
    }

    private lateinit var rootLayout: FrameLayout
    private lateinit var webView: WebView
    private val ioExecutor: ExecutorService = Executors.newFixedThreadPool(2)

    @Volatile
    private var safeTopDp: Int = 0

    @Volatile
    private var safeBottomDp: Int = 0

    @Volatile
    private var pageReady: Boolean = false

    private val backCallback = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            webView.evaluateJavascript("window.__unicAndroidBack ? window.__unicAndroidBack() : false") { result ->
                if (result != "true") {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        rootLayout = FrameLayout(this).apply {
            setBackgroundColor(AndroidColor.parseColor("#070A14"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(AndroidColor.TRANSPARENT)
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }

        configureWebSettings(webView.settings)
        webView.addJavascriptInterface(AndroidBridge(), BRIDGE_NAME)
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = createWebViewClient()

        rootLayout.addView(webView)
        setContentView(rootLayout)

        onBackPressedDispatcher.addCallback(this, backCallback)
        setupInsetsListener()
        syncSystemBars("#070A14", isLight = false)

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(ENTRY_URL)
        }

        syncRemoteScheduleInBackground()
    }

    override fun onResume() {
        super.onResume()
        if (::rootLayout.isInitialized) {
            ViewCompat.requestApplyInsets(rootLayout)
        }
        ScheduleWidgetProvider.updateAll(this)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (::webView.isInitialized) {
            webView.saveState(outState)
        }
    }

    override fun onDestroy() {
        ioExecutor.shutdownNow()
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface(BRIDGE_NAME)
            rootLayout.removeView(webView)
            webView.destroy()
        }
        super.onDestroy()
    }

    private fun configureWebSettings(settings: WebSettings) {
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.mediaPlaybackRequiresUserGesture = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.safeBrowsingEnabled = true
        }
    }

    private fun setupInsetsListener() {
        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
            )
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            val top = (bars.top / density).roundToInt().coerceAtLeast(0)
            val bottom = (bars.bottom / density).roundToInt().coerceAtLeast(0)
            if (top != safeTopDp || bottom != safeBottomDp) {
                safeTopDp = top
                safeBottomDp = bottom
                pushSafeInsetsToWeb()
            }
            insets
        }
        ViewCompat.requestApplyInsets(rootLayout)
    }

    private fun pushSafeInsetsToWeb() {
        if (!pageReady || !::webView.isInitialized) return
        val top = safeTopDp
        val bottom = safeBottomDp
        webView.post {
            webView.evaluateJavascript("window.__unicApplySafeInsets && window.__unicApplySafeInsets($top, $bottom);", null)
        }
    }

    private fun syncSystemBars(bgHex: String, isLight: Boolean) {
        runOnUiThread {
            try {
                val color = AndroidColor.parseColor(bgHex)
                if (::rootLayout.isInitialized) {
                    rootLayout.setBackgroundColor(color)
                }
            } catch (_: Throwable) {
                // Keep existing background color when string cannot be parsed
            }
            val controller = WindowInsetsControllerCompat(window, window.decorView)
            controller.isAppearanceLightStatusBars = isLight
            controller.isAppearanceLightNavigationBars = isLight
        }
    }

    private fun createWebViewClient(): WebViewClient {
        val wwwHandler = object : WebViewAssetLoader.PathHandler {
            private val assetsDelegate = WebViewAssetLoader.AssetsPathHandler(this@MainActivity)

            override fun handle(path: String): WebResourceResponse? {
                val clean = path.trimStart('/')
                val assetPath = if (clean.isEmpty()) "www/index.html" else "www/$clean"
                val response = assetsDelegate.handle(assetPath) ?: return null
                val mime = response.mimeType
                if (mime.isNullOrBlank() || mime == "application/octet-stream") {
                    response.mimeType = guessMimeType(clean)
                }
                if (response.encoding.isNullOrBlank() && isTextMime(response.mimeType)) {
                    response.encoding = "utf-8"
                }
                return response
            }
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_HOST)
            .addPathHandler("/", wwwHandler)
            .build()

        return object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? {
                val url = request.url
                if (url.host == "telegram.org" && url.path?.contains("telegram-web-app.js") == true) {
                    return WebResourceResponse(
                        "application/javascript",
                        "utf-8",
                        ByteArrayInputStream(ByteArray(0)),
                    )
                }

                if (url.host == ASSET_HOST && url.path == "/data/schedule.json") {
                    val cached = File(filesDir, CACHED_SCHEDULE_FILE)
                    if (cached.isFile && cached.length() > 10_000L) {
                        return try {
                            WebResourceResponse(
                                "application/json",
                                "utf-8",
                                FileInputStream(cached),
                            )
                        } catch (_: Throwable) {
                            assetLoader.shouldInterceptRequest(url)
                        }
                    }
                }

                return assetLoader.shouldInterceptRequest(url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean {
                val url = request.url
                if (url.host == ASSET_HOST) return false
                openExternalUrl(url.toString())
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                pageReady = true
                pushSafeInsetsToWeb()
            }
        }
    }

    private fun openExternalUrl(rawUrl: String) {
        val uri = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return
        val scheme = uri.scheme?.lowercase() ?: return
        if (scheme !in setOf("https", "http", "mailto", "tel")) return
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        }
    }

    private fun syncRemoteScheduleInBackground() {
        ioExecutor.execute {
            runCatching {
                val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                val cachedFile = File(filesDir, CACHED_SCHEDULE_FILE)
                val savedEtag = if (cachedFile.isFile) prefs.getString(PREF_SCHEDULE_ETAG, null) else null

                val conn = (URL("$WORKER_BASE_URL/api/native/schedule").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 12000
                    setRequestProperty("Accept", "application/json")
                    if (!savedEtag.isNullOrBlank()) {
                        setRequestProperty("If-None-Match", savedEtag)
                    }
                }
                try {
                    val status = conn.responseCode
                    if (status == HttpURLConnection.HTTP_OK) {
                        val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                        val parsed = JSONObject(body)
                        if (parsed.has("groups") && parsed.has("faculties")) {
                            val tmp = File(filesDir, "$CACHED_SCHEDULE_FILE.tmp")
                            tmp.writeText(body, Charsets.UTF_8)
                            if (tmp.renameTo(cachedFile)) {
                                conn.getHeaderField("ETag")?.takeIf { it.isNotBlank() }?.let { etag ->
                                    prefs.edit().putString(PREF_SCHEDULE_ETAG, etag).apply()
                                }
                                ScheduleWidgetProvider.updateAll(this@MainActivity)
                            }
                        }
                    }
                } finally {
                    conn.disconnect()
                }
            }
        }
    }

    private fun guessMimeType(path: String): String {
        val lower = path.lowercase()
        return when {
            lower.endsWith(".html") || lower.isEmpty() -> "text/html"
            lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
            lower.endsWith(".css") -> "text/css"
            lower.endsWith(".json") -> "application/json"
            lower.endsWith(".svg") -> "image/svg+xml"
            lower.endsWith(".webp") -> "image/webp"
            lower.endsWith(".png") -> "image/png"
            else -> "application/octet-stream"
        }
    }

    private fun isTextMime(mime: String?): Boolean {
        val m = mime?.lowercase() ?: return false
        return m.startsWith("text/") ||
            m == "application/javascript" ||
            m == "application/json" ||
            m == "image/svg+xml"
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun getSafeInsetsJson(): String =
            """{"top":$safeTopDp,"bottom":$safeBottomDp}"""

        @JavascriptInterface
        fun onAppReady() {
            pageReady = true
            pushSafeInsetsToWeb()
        }

        @JavascriptInterface
        fun setBackEnabled(enabled: Boolean) {
            runOnUiThread {
                backCallback.isEnabled = enabled
            }
        }

        @JavascriptInterface
        fun setSystemBars(bgHex: String, isLight: Boolean) {
            syncSystemBars(bgHex, isLight)
        }

        @JavascriptInterface
        fun haptic(kind: String) {
            runOnUiThread {
                val feedbackConstant = when (kind) {
                    "heavy", "error" -> HapticFeedbackConstants.LONG_PRESS
                    "medium" -> HapticFeedbackConstants.VIRTUAL_KEY
                    "selection" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                        HapticFeedbackConstants.TEXT_HANDLE_MOVE
                    } else {
                        HapticFeedbackConstants.CLOCK_TICK
                    }
                    else -> HapticFeedbackConstants.KEYBOARD_TAP
                }
                runCatching {
                    webView.performHapticFeedback(feedbackConstant)
                }
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread {
                openExternalUrl(url)
            }
        }

        @JavascriptInterface
        fun isShortcutSupported(): Boolean =
            ShortcutManagerCompat.isRequestPinShortcutSupported(this@MainActivity)

        @JavascriptInterface
        fun addToHomeScreen(groupName: String) {
            runOnUiThread {
                if (!ShortcutManagerCompat.isRequestPinShortcutSupported(this@MainActivity)) {
                    android.widget.Toast.makeText(
                        this@MainActivity,
                        "Добавьте ярлык через меню лаунчера Android",
                        android.widget.Toast.LENGTH_SHORT,
                    ).show()
                    return@runOnUiThread
                }
                val cleanGroup = groupName.trim().take(24)
                val shortcutIntent = Intent(this@MainActivity, MainActivity::class.java).apply {
                    action = Intent.ACTION_VIEW
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                }
                val shortcut = ShortcutInfoCompat.Builder(
                    this@MainActivity,
                    "unic_schedule_${cleanGroup.ifEmpty { "home" }}",
                )
                    .setShortLabel(if (cleanGroup.isNotEmpty()) "UNIC · $cleanGroup" else "UNIC")
                    .setLongLabel(if (cleanGroup.isNotEmpty()) "Расписание $cleanGroup" else "Расписание БТЭУ ПК")
                    .setIcon(IconCompat.createWithResource(this@MainActivity, R.mipmap.ic_launcher))
                    .setIntent(shortcutIntent)
                    .build()
                runCatching {
                    ShortcutManagerCompat.requestPinShortcut(this@MainActivity, shortcut, null)
                }
            }
        }

        @JavascriptInterface
        fun saveWidgetSelection(groupName: String, languageCode: String) {
            val cleanGroup = groupName.trim().take(24)
            val cleanLanguage = languageCode.trim().take(32)
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putString(PREF_WIDGET_GROUP, cleanGroup)
                .putString(PREF_WIDGET_LANG, cleanLanguage)
                .apply()
            runOnUiThread { ScheduleWidgetProvider.updateAll(this@MainActivity) }
        }

        @JavascriptInterface
        fun saveWidgetOverrides(overridesJson: String) {
            val safeJson = overridesJson.take(100_000)
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putString(PREF_WIDGET_OVERRIDES, safeJson)
                .apply()
            runOnUiThread { ScheduleWidgetProvider.updateAll(this@MainActivity) }
        }

        @JavascriptInterface
        fun submitFeedbackAsync(reqId: String, payloadJson: String) {
            ioExecutor.execute {
                var status = 503
                var bodyText = """{"ok":false,"error":"network"}"""
                runCatching {
                    val conn = (URL("$WORKER_BASE_URL/api/native/feedback").openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 8000
                        readTimeout = 10000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    }
                    try {
                        conn.outputStream.use { os ->
                            os.write(payloadJson.toByteArray(Charsets.UTF_8))
                        }
                        status = conn.responseCode
                        val stream = if (status in 200..399) conn.inputStream else conn.errorStream
                        if (stream != null) {
                            bodyText = stream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                        }
                    } finally {
                        conn.disconnect()
                    }
                }
                val quotedId = JSONObject.quote(reqId)
                val quotedBody = JSONObject.quote(bodyText)
                webView.post {
                    webView.evaluateJavascript(
                        "window.__unicResolveBridge && window.__unicResolveBridge($quotedId, $status, $quotedBody);",
                        null,
                    )
                }
            }
        }
    }
}
