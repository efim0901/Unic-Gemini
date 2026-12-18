package by.bteu.unic.widget

import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.LessonItem
import by.bteu.unic.model.PersonalOverride
import by.bteu.unic.model.ScheduleData
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime

data class ScheduleWidgetState(
    val groupName: String,
    val dateLabel: String,
    val statusLabel: String,
    val mainTitle: String,
    val mainDetails: String,
    val countdownLabel: String,
    val countdownTarget: LocalDateTime?,
    val nextTitle: String,
    val nextDetails: String,
    val showNext: Boolean,
    val progressPercent: Int,
) {
    companion object {
        fun calculate(
            data: ScheduleData,
            groupName: String?,
            language: String?,
            overrides: List<PersonalOverride>,
            now: LocalDateTime = ScheduleEngine.minskNow(),
        ): ScheduleWidgetState {
            val group = groupName?.takeIf { data.groups.containsKey(it) }
                ?: return ScheduleWidgetState(
                    groupName = "UNIC",
                    dateLabel = "Расписание БТЭУ ПК",
                    statusLabel = "НАСТРОЙКА",
                    mainTitle = "Выберите свою группу",
                    mainDetails = "Откройте UNIC и выберите группу — виджет заполнится автоматически.",
                    countdownLabel = "",
                    countdownTarget = null,
                    nextTitle = "",
                    nextDetails = "",
                    showNext = false,
                    progressPercent = 0,
                )

            fun entriesFor(date: LocalDate): List<Entry> {
                val iso = ScheduleEngine.toIso(date)
                val day = ScheduleEngine.scheduleFor(data, group, iso, language)
                val merged = ScheduleEngine.applyOverrides(day.lessons, iso, day.weekType, overrides, group)
                return (merged + day.exams)
                    .mapNotNull { entryOf(date, it) }
                    .sortedBy { it.start }
            }

            val today = now.toLocalDate()
            val todayEntries = entriesFor(today)
            val active = todayEntries.firstOrNull { entry ->
                !entry.lesson.exam &&
                    entry.end != null &&
                    !now.isBefore(entry.start) &&
                    now.isBefore(entry.end)
            }
            val nextToday = if (active != null) {
                todayEntries.firstOrNull { it.start >= (active.end ?: now).plusSeconds(1) }
            } else {
                todayEntries.firstOrNull { it.start.isAfter(now) }
            }

            val nextFuture = if (nextToday == null) {
                (1L..21L).asSequence()
                    .map { today.plusDays(it) }
                    .mapNotNull { date -> entriesFor(date).firstOrNull()?.let { date to it } }
                    .firstOrNull()
                    ?.second
            } else null

            val selectedNext = nextToday ?: nextFuture
            val dateLabel = (ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(today)] ?: "") +
                ", " + today.dayOfMonth + " " + ScheduleEngine.MONTH_NAMES_GEN[today.monthValue - 1]

            if (active != null) {
                val next = selectedNext
                return ScheduleWidgetState(
                    groupName = group,
                    dateLabel = dateLabel,
                    statusLabel = "ИДЁТ СЕЙЧАС",
                    mainTitle = active.lesson.subject.ifBlank { "Занятие" },
                    mainDetails = active.details,
                    countdownLabel = "До конца пары",
                    countdownTarget = active.end,
                    nextTitle = next?.lesson?.subject.orEmpty(),
                    nextDetails = next?.let { it.detailsWithDate(today) }.orEmpty(),
                    showNext = next != null,
                    progressPercent = progress(now, active.start, active.end),
                )
            }

            if (selectedNext != null) {
                val sameDay = selectedNext.date == today
                val previous = if (sameDay) {
                    todayEntries.filter { it.end != null && !it.end!!.isAfter(now) }
                        .maxByOrNull { it.end!! }
                } else null
                val gapMinutes = previous?.end?.let {
                    Duration.between(it, selectedNext.start).toMinutes().coerceAtLeast(0)
                }
                val status = when {
                    !sameDay -> "СЛЕДУЮЩИЙ УЧЕБНЫЙ ДЕНЬ"
                    previous == null -> "СЛЕДУЮЩАЯ ПАРА"
                    gapMinutes != null && gapMinutes >= 60 -> "БОЛЬШОЕ ОКНО"
                    else -> "ПЕРЕМЕНА"
                }
                val upcomingAfter = if (sameDay) {
                    todayEntries.firstOrNull { it.start.isAfter(selectedNext.start) }
                } else null
                val mainDetails = if (sameDay) {
                    selectedNext.details
                } else {
                    (ScheduleEngine.DAY_SHORT[ScheduleEngine.isoWeekday(selectedNext.date)] ?: "") +
                        ", " + selectedNext.date.dayOfMonth + " " +
                        ScheduleEngine.MONTH_NAMES_GEN[selectedNext.date.monthValue - 1] + " · " +
                        selectedNext.details
                }
                return ScheduleWidgetState(
                    groupName = group,
                    dateLabel = dateLabel,
                    statusLabel = status,
                    mainTitle = selectedNext.lesson.subject.ifBlank { "Занятие" },
                    mainDetails = mainDetails,
                    countdownLabel = if (sameDay) "До начала" else "До следующего занятия",
                    countdownTarget = selectedNext.start,
                    nextTitle = upcomingAfter?.lesson?.subject.orEmpty(),
                    nextDetails = upcomingAfter?.details.orEmpty(),
                    showNext = upcomingAfter != null,
                    progressPercent = 0,
                )
            }

            return ScheduleWidgetState(
                groupName = group,
                dateLabel = dateLabel,
                statusLabel = "НА СЕГОДНЯ ВСЁ",
                mainTitle = "Занятия завершены",
                mainDetails = "На ближайшие три недели занятий по выбранной группе не найдено.",
                countdownLabel = "",
                countdownTarget = null,
                nextTitle = "",
                nextDetails = "",
                showNext = false,
                progressPercent = 0,
            )
        }

        private fun entryOf(date: LocalDate, lesson: LessonItem): Entry? {
            val startTime = parseTime(lesson.start) ?: return null
            val start = LocalDateTime.of(date, startTime)
            val end = lesson.end?.let(::parseTime)?.let { LocalDateTime.of(date, it) }
            val parts = buildList {
                lesson.pair?.let { add(it.toString() + "-я пара") }
                add(if (end != null) lesson.start + "–" + lesson.end else lesson.start)
                lesson.room?.takeIf { it.isNotBlank() }?.let { add("ауд. " + it) }
                lesson.type?.takeIf { it.isNotBlank() }?.let { add(it) }
            }
            return Entry(date, lesson, start, end, parts.joinToString(" · "))
        }

        private fun parseTime(value: String): LocalTime? =
            runCatching { LocalTime.parse(value.trim()) }.getOrNull()

        private fun progress(now: LocalDateTime, start: LocalDateTime, end: LocalDateTime?): Int {
            if (end == null) return 0
            val total = Duration.between(start, end).toMillis()
            if (total <= 0L) return 0
            val elapsed = Duration.between(start, now).toMillis().coerceIn(0L, total)
            return ((elapsed * 100L) / total).toInt().coerceIn(0, 100)
        }

        private data class Entry(
            val date: LocalDate,
            val lesson: LessonItem,
            val start: LocalDateTime,
            val end: LocalDateTime?,
            val details: String,
        ) {
            fun detailsWithDate(today: LocalDate): String =
                if (date == today) details
                else date.dayOfMonth.toString() + " " +
                    ScheduleEngine.MONTH_NAMES_GEN[date.monthValue - 1] + " · " + details
        }
    }
}
