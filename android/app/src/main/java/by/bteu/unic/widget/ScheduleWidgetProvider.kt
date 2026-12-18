package by.bteu.unic.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import by.bteu.unic.MainActivity
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.PersonalOverride
import by.bteu.unic.model.ScheduleData
import java.io.File
import java.time.Duration
import java.time.ZoneOffset
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.json.JSONObject

class ScheduleWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_REFRESH = "by.bteu.unic.widget.ACTION_REFRESH"
        private const val PREFS_NAME = "unic_android_shell"
        private const val KEY_GROUP = "widget_group_name"
        private const val KEY_LANGUAGE = "widget_language"
        private const val KEY_OVERRIDES = "widget_overrides_json"
        private const val SCHEDULE_FILE = "schedule.json"

        private val json = Json {
            ignoreUnknownKeys = true
            isLenient = true
        }

        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, ScheduleWidgetProvider::class.java))
            if (ids.isNotEmpty()) {
                ids.forEach { render(context, manager, it) }
            }
        }

        private fun render(context: Context, manager: AppWidgetManager, widgetId: Int) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val schedule = loadSchedule(context)
            val group = prefs.getString(KEY_GROUP, null)
            val language = prefs.getString(KEY_LANGUAGE, null)
            val overrides = loadOverrides(prefs.getString(KEY_OVERRIDES, null))
            val state = if (schedule != null) {
                ScheduleWidgetState.calculate(
                    data = schedule,
                    groupName = group,
                    language = language,
                    overrides = overrides,
                )
            } else {
                ScheduleWidgetState(
                    groupName = group ?: "UNIC",
                    dateLabel = "Расписание БТЭУ ПК",
                    statusLabel = "ОФЛАЙН",
                    mainTitle = "Не удалось открыть расписание",
                    mainDetails = "Откройте приложение, чтобы обновить данные.",
                    countdownLabel = "",
                    countdownTarget = null,
                    nextTitle = "",
                    nextDetails = "",
                    showNext = false,
                    progressPercent = 0,
                )
            }

            val views = RemoteViews(context.packageName, R.layout.widget_schedule)
            views.setTextViewText(R.id.widget_group, state.groupName)
            views.setTextViewText(R.id.widget_date, state.dateLabel)
            views.setTextViewText(R.id.widget_status, state.statusLabel)
            views.setTextViewText(R.id.widget_main_title, state.mainTitle)
            views.setTextViewText(R.id.widget_main_details, state.mainDetails)
            views.setProgressBar(R.id.widget_progress, 100, state.progressPercent, false)

            if (state.countdownTarget != null && state.countdownLabel.isNotBlank()) {
                val now = ScheduleEngine.minskNow()
                val remaining = Duration.between(now, state.countdownTarget).toMillis().coerceAtLeast(0L)
                val base = SystemClock.elapsedRealtime() + remaining
                views.setTextViewText(R.id.widget_countdown_label, state.countdownLabel)
                views.setChronometer(R.id.widget_countdown, base, "%s", true)
                views.setViewVisibility(R.id.widget_countdown_group, View.VISIBLE)
            } else {
                views.setViewVisibility(R.id.widget_countdown_group, View.GONE)
            }

            if (state.showNext) {
                views.setTextViewText(R.id.widget_next_title, state.nextTitle)
                views.setTextViewText(R.id.widget_next_details, state.nextDetails)
                views.setViewVisibility(R.id.widget_next_block, View.VISIBLE)
            } else {
                views.setViewVisibility(R.id.widget_next_block, View.GONE)
            }

            val openIntent = Intent(context, MainActivity::class.java).apply {
                action = Intent.ACTION_MAIN
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val openPending = PendingIntent.getActivity(
                context,
                4101,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            views.setOnClickPendingIntent(R.id.widget_root, openPending)
            manager.updateAppWidget(widgetId, views)
            scheduleNextRefresh(context, state.countdownTarget)
        }

        private fun loadSchedule(context: Context): ScheduleData? {
            val cached = File(context.filesDir, SCHEDULE_FILE)
            val raw = runCatching {
                if (cached.isFile && cached.length() > 10_000L) {
                    cached.readText(Charsets.UTF_8)
                } else {
                    context.assets.open("www/data/schedule.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
                }
            }.getOrNull() ?: return null
            return runCatching { json.decodeFromString<ScheduleData>(raw) }.getOrNull()
        }

        private fun loadOverrides(raw: String?): List<PersonalOverride> {
            if (raw.isNullOrBlank()) return emptyList()
            return runCatching {
                val items = JSONObject(raw).optJSONArray("items") ?: return emptyList()
                json.decodeFromString<List<PersonalOverride>>(items.toString())
            }.getOrDefault(emptyList())
        }

        private fun scheduleNextRefresh(context: Context, target: java.time.LocalDateTime?) {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val intent = Intent(context, ScheduleWidgetProvider::class.java).setAction(ACTION_REFRESH)
            val pending = PendingIntent.getBroadcast(
                context,
                4102,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            if (target == null) {
                alarmManager.cancel(pending)
                return
            }

            val targetMillis = target.toInstant(ZoneOffset.ofHours(3)).toEpochMilli()
            val triggerAt = maxOf(targetMillis, System.currentTimeMillis() + 1_000L)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pending)
            } else {
                alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAt, pending)
            }
        }
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        appWidgetIds.forEach { render(context, appWidgetManager, it) }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        when (intent.action) {
            ACTION_REFRESH,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> updateAll(context)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: android.os.Bundle,
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
        render(context, appWidgetManager, appWidgetId)
    }
}
