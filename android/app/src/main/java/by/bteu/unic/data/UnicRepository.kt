package by.bteu.unic.data

import android.content.Context
import androidx.compose.runtime.Immutable
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import by.bteu.unic.model.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

private val Context.dataStore by preferencesDataStore(name = "unic_prefs")

@Immutable
data class UserPrefsSnapshot(
    val facultyCode: String? = null,
    val groupName: String? = null,
    val langCode: String? = null,
    val appearanceMode: AppearanceMode = AppearanceMode.DARK,
    val paletteId: ThemePaletteId = ThemePaletteId.BTEU,
    val customColors: CustomThemeColors = CustomThemeColors(),
    val designMode: DesignMode = DesignMode.V2,
    val holidayMode: HolidayMode = HolidayMode.AUTO,
    val holidayCollapsedDay: String? = null,
    val overrides: List<PersonalOverride> = emptyList(),
    val foundUnics: Set<String> = emptySet(),
)

class UnicRepository(private val context: Context) {
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    private object Keys {
        val FACULTY = stringPreferencesKey("faculty")
        val GROUP = stringPreferencesKey("group")
        val LANG = stringPreferencesKey("lang")
        val APPEARANCE = stringPreferencesKey("appearance")
        val PALETTE = stringPreferencesKey("palette")
        val CUSTOM_COLORS = stringPreferencesKey("custom_colors")
        val DESIGN = stringPreferencesKey("design")
        val HOLIDAY = stringPreferencesKey("holiday")
        val HOLIDAY_COLLAPSED_DAY = stringPreferencesKey("holiday_collapsed_day")
        val OVERRIDES = stringPreferencesKey("overrides")
        val UNICS = stringPreferencesKey("found_unics")
        val SCHEDULE_ETAG = stringPreferencesKey("schedule_etag")
    }

    val prefsFlow: Flow<UserPrefsSnapshot> = context.dataStore.data.map { prefs ->
        val appearance = AppearanceMode.entries.firstOrNull { it.id == prefs[Keys.APPEARANCE] } ?: AppearanceMode.DARK
        val palette = ThemePaletteId.entries.firstOrNull { it.id == prefs[Keys.PALETTE] } ?: ThemePaletteId.BTEU
        val design = DesignMode.entries.firstOrNull { it.id == prefs[Keys.DESIGN] } ?: DesignMode.V2
        val holiday = HolidayMode.entries.firstOrNull { it.id == prefs[Keys.HOLIDAY] } ?: HolidayMode.AUTO
        val custom = prefs[Keys.CUSTOM_COLORS]?.let {
            runCatching { json.decodeFromString<CustomThemeColors>(it) }.getOrNull()
        } ?: CustomThemeColors()
        val overrides = prefs[Keys.OVERRIDES]?.let {
            runCatching { json.decodeFromString<List<PersonalOverride>>(it) }.getOrNull()
        } ?: emptyList()
        val unics = prefs[Keys.UNICS]?.let {
            runCatching { json.decodeFromString<Set<String>>(it) }.getOrNull()
        } ?: emptySet()

        UserPrefsSnapshot(
            facultyCode = prefs[Keys.FACULTY],
            groupName = prefs[Keys.GROUP],
            langCode = prefs[Keys.LANG]?.ifBlank { null },
            appearanceMode = appearance,
            paletteId = palette,
            customColors = custom,
            designMode = design,
            holidayMode = holiday,
            holidayCollapsedDay = prefs[Keys.HOLIDAY_COLLAPSED_DAY],
            overrides = overrides,
            foundUnics = unics,
        )
    }

    private val cacheFile by lazy { File(context.filesDir, "schedule_cache.json") }
    private val tmpFile by lazy { File(context.filesDir, "schedule_cache.json.tmp") }
    private val bakFile by lazy { File(context.filesDir, "schedule_cache.json.bak") }

    suspend fun loadSchedule(): ScheduleData = withContext(Dispatchers.IO) {
        if (cacheFile.exists()) {
            val fromCache = runCatching {
                val text = cacheFile.readText(Charsets.UTF_8)
                val parsed = json.decodeFromString<ScheduleData>(text)
                if (parsed.faculties.isNotEmpty() && parsed.groups.isNotEmpty()) parsed else null
            }.getOrNull()
            if (fromCache != null) return@withContext fromCache
        }
        if (bakFile.exists()) {
            val fromBak = runCatching {
                val text = bakFile.readText(Charsets.UTF_8)
                val parsed = json.decodeFromString<ScheduleData>(text)
                if (parsed.faculties.isNotEmpty() && parsed.groups.isNotEmpty()) parsed else null
            }.getOrNull()
            if (fromBak != null) return@withContext fromBak
        }
        val raw = context.assets.open("schedule.json").bufferedReader().use { it.readText() }
        json.decodeFromString<ScheduleData>(raw)
    }

    suspend fun syncRemoteSchedule(
        baseUrl: String = "https://unic.firws.workers.dev"
    ): Result<ScheduleData> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trimEnd('/')
            val cachedEtag = runCatching { context.dataStore.data.firstOrNull()?.get(Keys.SCHEDULE_ETAG) }.getOrNull()
            val conn = (URL("$cleanBase/api/native/schedule").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 15000
                setRequestProperty("Accept", "application/json")
                if (!cachedEtag.isNullOrBlank()) {
                    setRequestProperty("If-None-Match", cachedEtag)
                }
            }
            val code = conn.responseCode
            if (code == HttpURLConnection.HTTP_NOT_MODIFIED) {
                conn.disconnect()
                return@runCatching loadSchedule()
            }
            if (code !in 200..299) {
                conn.disconnect()
                error("HTTP $code")
            }
            val newEtag = conn.getHeaderField("ETag")
            val length = conn.contentLengthLong
            if (length > 10 * 1024 * 1024) {
                conn.disconnect()
                error("Schedule payload too large: $length bytes")
            }
            val raw = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            conn.disconnect()
            val parsed = json.decodeFromString<ScheduleData>(raw)
            if (parsed.faculties.isEmpty() || parsed.groups.isEmpty()) {
                error("Invalid schedule schema received from server")
            }
            // Atomic file write
            tmpFile.writeText(raw, Charsets.UTF_8)
            if (cacheFile.exists()) {
                bakFile.delete()
                cacheFile.renameTo(bakFile)
            }
            tmpFile.renameTo(cacheFile)
            if (!newEtag.isNullOrBlank()) {
                runCatching {
                    context.dataStore.edit { p -> p[Keys.SCHEDULE_ETAG] = newEtag }
                }
            }
            parsed
        }
    }

    suspend fun setGroup(facultyCode: String, groupName: String, langCode: String?) {
        context.dataStore.edit { p ->
            p[Keys.FACULTY] = facultyCode
            p[Keys.GROUP] = groupName
            if (!langCode.isNullOrBlank()) p[Keys.LANG] = langCode else p.remove(Keys.LANG)
        }
    }

    suspend fun setLanguage(langCode: String?) {
        context.dataStore.edit { p ->
            if (!langCode.isNullOrBlank()) p[Keys.LANG] = langCode else p.remove(Keys.LANG)
        }
    }

    suspend fun setAppearance(mode: AppearanceMode) {
        context.dataStore.edit { p -> p[Keys.APPEARANCE] = mode.id }
    }

    suspend fun setPalette(palette: ThemePaletteId) {
        context.dataStore.edit { p -> p[Keys.PALETTE] = palette.id }
    }

    suspend fun saveCustomColors(colors: CustomThemeColors) {
        context.dataStore.edit { p ->
            p[Keys.CUSTOM_COLORS] = json.encodeToString(colors)
            p[Keys.PALETTE] = ThemePaletteId.CUSTOM.id
        }
    }

    suspend fun resetTheme() {
        context.dataStore.edit { p ->
            p[Keys.APPEARANCE] = AppearanceMode.DARK.id
            p[Keys.PALETTE] = ThemePaletteId.BTEU.id
        }
    }

    suspend fun setDesignMode(mode: DesignMode) {
        context.dataStore.edit { p -> p[Keys.DESIGN] = mode.id }
    }

    suspend fun setHolidayMode(mode: HolidayMode) {
        context.dataStore.edit { p -> p[Keys.HOLIDAY] = mode.id }
    }

    suspend fun setHolidayCollapsedDay(day: String?) {
        context.dataStore.edit { p ->
            if (day != null) p[Keys.HOLIDAY_COLLAPSED_DAY] = day else p.remove(Keys.HOLIDAY_COLLAPSED_DAY)
        }
    }

    suspend fun saveOverrides(list: List<PersonalOverride>) {
        context.dataStore.edit { p -> p[Keys.OVERRIDES] = json.encodeToString(list.takeLast(300)) }
    }

    suspend fun saveFoundUnics(ids: Set<String>) {
        context.dataStore.edit { p -> p[Keys.UNICS] = json.encodeToString(ids) }
    }

    suspend fun submitFeedback(
        baseUrl: String,
        topic: String,
        text: String,
        contact: String?,
        groupName: String?,
        langCode: String? = null,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trimEnd('/')
            val conn = (URL("$cleanBase/api/native/feedback").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = 8000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
            }
            val payload = buildString {
                append('{')
                append("\"topic\":").append(json.encodeToString(topic)).append(',')
                append("\"text\":").append(json.encodeToString(text))
                if (!contact.isNullOrBlank()) append(",\"contact\":").append(json.encodeToString(contact))
                if (!groupName.isNullOrBlank()) append(",\"group\":").append(json.encodeToString(groupName))
                if (!langCode.isNullOrBlank()) append(",\"lang\":").append(json.encodeToString(langCode))
                append('}')
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(payload) }
            val code = conn.responseCode
            conn.disconnect()
            if (code !in 200..299) {
                when (code) {
                    429 -> error("Превышен дневной лимит обращений")
                    400 -> error("Проверьте длину сообщения (от 5 до 2000 символов)")
                    else -> error("Сервер вернул $code")
                }
            }
        }
    }
}
