package by.bteu.unic.model

import androidx.compose.runtime.Immutable
import kotlinx.serialization.Serializable

@Immutable
@Serializable
data class ScheduleData(
    val meta: ScheduleMeta = ScheduleMeta(),
    val calls: List<CallSlot> = emptyList(),
    val weekCalendar: Map<String, List<List<String>>> = emptyMap(),
    val languages: Map<String, String> = emptyMap(),
    val faculties: List<Faculty> = emptyList(),
    val groups: Map<String, GroupData> = emptyMap(),
)

@Immutable
@Serializable
data class ScheduleMeta(
    val version: String = "3.1",
    val updated_at: String = "",
    val university: String = "БТЭУ ПК",
    val universityFull: String = "",
    val city: String = "Гомель",
    val semester: String = "1 семестр 2026/2027",
    val semesterStart: String = "2026-09-14",
    val source: String = "",
    val total_groups: Int = 0,
)

@Immutable
@Serializable
data class CallSlot(
    val pair: Int,
    val start: String,
    val end: String,
    val `break`: String = "",
)

@Immutable
@Serializable
data class Faculty(
    val code: String,
    val short: String = "",
    val name: String,
    val url: String = "",
    val groups: List<String> = emptyList(),
) {
    val displayShort: String get() = short.ifBlank { code }
}

@Immutable
@Serializable
data class GroupData(
    val faculty: String = "",
    val course: Int = 1,
    val form: String = "",
    val languages: List<String> = emptyList(),
    val weeks: Map<String, Map<String, List<RawLesson>>> = emptyMap(),
    val exams: List<ExamItem> = emptyList(),
    val sessions: List<SessionItem> = emptyList(),
    val curriculum: List<CurriculumItem> = emptyList(),
)

@Immutable
@Serializable
data class RawLesson(
    val pair: Int? = null,
    val start: String = "",
    val end: String = "",
    val subject: String = "",
    val type: String? = null,
    val room: String? = null,
    val teacher: String? = null,
    val from: String? = null,
    val lang: String? = null,
    val subgroup: String? = null,
)

@Immutable
@Serializable
data class ExamItem(
    val date: String = "",
    val start: String = "",
    val subject: String = "",
    val type: String? = null,
    val room: String? = null,
    val teacher: String? = null,
)

@Immutable
@Serializable
data class SessionItem(
    val date: String = "",
    val start: String = "",
    val end: String = "",
    val subject: String = "",
    val type: String? = null,
    val room: String? = null,
    val teacher: String? = null,
)

@Immutable
@Serializable
data class CurriculumItem(
    val date: String = "",
    val pair: Int? = null,
    val start: String = "",
    val end: String = "",
    val subject: String = "",
    val type: String? = null,
    val room: String? = null,
    val teacher: String? = null,
    val subgroup: String? = null,
)

@Immutable
data class LessonItem(
    val pair: Int? = null,
    val start: String = "",
    val end: String? = null,
    val subject: String = "",
    val type: String? = null,
    val room: String? = null,
    val teacher: String? = null,
    val from: String? = null,
    val lang: String? = null,
    val subgroup: String? = null,
    val variantCount: Int = 1,
    val exam: Boolean = false,
    val session: Boolean = false,
    val curriculum: Boolean = false,
    val custom: Boolean = false,
    val edited: Boolean = false,
    val ovKey: String? = null,
    val ovId: String? = null,
    val orig: LessonItem? = null,
)

enum class OverrideKind { EDIT, HIDE, ADD }

enum class OverrideScope(val priority: Int, val label: String) {
    DATE(3, "Только в этот день"),
    SERIES(2, "По таким же неделям"),
    WEEKDAY(1, "На обеих неделях"),
}

@Immutable
@Serializable
data class OverrideFields(
    val pair: Int? = null,
    val subject: String? = null,
    val type: String? = null,
    val room: String? = null,
    val teacher: String? = null,
    val start: String? = null,
    val end: String? = null,
)

@Immutable
@Serializable
data class PersonalOverride(
    val id: String,
    val group: String,
    val kind: String, // "edit", "hide", "add"
    val scope: String, // "date", "series", "weekday"
    val date: String? = null,
    val weekday: Int,
    val weekType: String? = null,
    val title: String? = null,
    val key: String? = null,
    val fields: OverrideFields = OverrideFields(),
)

@Serializable
data class PortableOverridesPayload(
    val format: String = "unic-overrides-v1",
    val version: Int = 1,
    val exportedAt: Long = 0L,
    val group: String? = null,
    val items: List<PersonalOverride> = emptyList(),
)

data class OverrideImportResult(
    val success: Boolean,
    val overrides: List<PersonalOverride>,
    val importedCount: Int,
    val skippedCount: Int,
    val error: String? = null,
)

enum class LessonTone { LECTURE, PRACTICE, INFO, EXAM }

enum class SessionFilter(val label: String) {
    ALL("Все"),
    CREDITS("Зачёты"),
    EXAMS("Экзамены"),
}

enum class AppearanceMode(val id: String, val label: String) {
    SYSTEM("system", "Авто"),
    DARK("dark", "Тёмная"),
    LIGHT("light", "Светлая"),
}

enum class ThemePaletteId(val id: String, val label: String, val subtitle: String) {
    BTEU("bteu", "БТЭУ", "Сапфир"),
    TEAL2026("teal2026", "Морской 2026", "Цвет 2026"),
    EMERALD("emerald", "Изумруд", "Хвойный"),
    VIOLET("violet", "Лаванда", "Космос"),
    ROSE("rose", "Розовый кварц", "Тёплый"),
    AMBER("amber", "Янтарь", "Золото"),
    CUSTOM("custom", "Своя", "Личная"),
}

@Immutable
@Serializable
data class CustomThemeColors(
    val background: String = "#080E1B",
    val surface: String = "#121E32",
    val accent: String = "#5D8DFF",
    val text: String = "#F1F5FF",
    val muted: String = "#9EABC4",
)

enum class DesignMode(val id: String, val title: String, val subtitle: String) {
    V2("v2", "Новое", "Лента дня, неделя на шкале, цвета БТЭУ"),
    CLASSIC("classic", "Классическое", "Шкала дня и карточки пар, как раньше"),
}

enum class HolidayMode(val id: String, val title: String, val subtitle: String) {
    NORMAL("normal", "Обычная", "Без сезонного оформления"),
    AUTO("auto", "Автоматически", "Сезонное оформление по календарю"),
}

enum class MainTab(val title: String) {
    SCHEDULE("Расписание"),
    EXAMS("Сессия"),
    PROFILE("Настройки"),
}

enum class SubScreen {
    PICKER,
    CALLS,
    FEEDBACK,
}

enum class ScheduleViewMode(val label: String) {
    DAY("День"),
    WEEK("Неделя"),
}

enum class SpatialKind { SIGNAL, SEARCH, CHILL, EXAMS, CALLS }

@Immutable
data class AcademicHourSegment(
    val n: Int,
    val of: Int,
    val start: String,
    val end: String,
    val fromMinutes: Int,
    val toMinutes: Int,
)

@Immutable
data class TimelineSegment(
    val kind: String, // "hour", "short", "gap"
    val pair: Int? = null,
    val n: Int = 1,
    val of: Int = 1,
    val start: String = "",
    val end: String = "",
    val fromMinutes: Int = 0,
    val toMinutes: Int = 0,
)

@Immutable
data class TimelineNowState(
    val minutes: Int,
    val current: TimelineSegment?,
    val next: TimelineSegment?,
    val progress: Float,
    val beforeStart: Boolean,
    val afterEnd: Boolean,
    val leftMinutes: Int,
)

@Immutable
data class LessonSlot(
    val start: String,
    val end: String,
    val items: List<LessonItem>,
)

@Immutable
data class DayScheduleResult(
    val weekType: String?,
    val lessons: List<LessonItem>,
    val exams: List<LessonItem>,
    val isWeekend: Boolean,
)

@Immutable
data class CalendarDayMark(
    val pairCount: Int,
    val hasExam: Boolean,
)

@Immutable
data class TeacherTextPart(
    val text: String,
    val key: String? = null,
)

@Immutable
data class TeacherItem(
    val start: String,
    val end: String?,
    val pair: Int?,
    val subject: String,
    val type: String?,
    val room: String?,
    val lang: String?,
    val exam: Boolean,
    val groups: List<String>,
)

@Immutable
data class TeacherDaySchedule(
    val iso: String,
    val items: List<TeacherItem>,
)

@Immutable
data class HolidayGreetingState(
    val key: String,
    val title: String,
    val text: String,
    val num: String,
    val label: String,
    val extra: String,
    val variant: String, // snow, gold, festive, ny-eve, ny-day, calm
)

@Immutable
data class EasterEggDef(
    val id: String,
    val label: String,
)
