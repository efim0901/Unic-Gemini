package by.bteu.unic.domain

import by.bteu.unic.model.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.ZoneOffset
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.max

object ScheduleEngine {
    const val HOUR_MINUTES = 45
    const val SHORT_BREAK_MINUTES = 5
    private const val MINSK_OFFSET_HOURS = 3

    val DAY_NAMES = mapOf(
        1 to "Понедельник",
        2 to "Вторник",
        3 to "Среда",
        4 to "Четверг",
        5 to "Пятница",
        6 to "Суббота",
        7 to "Воскресенье",
    )

    val DAY_NAMES_ACCUSATIVE = mapOf(
        1 to "понедельникам",
        2 to "вторникам",
        3 to "средам",
        4 to "четвергам",
        5 to "пятницам",
        6 to "субботам",
        7 to "воскресеньям",
    )

    val DAY_SHORT = mapOf(
        1 to "Пн", 2 to "Вт", 3 to "Ср", 4 to "Чт", 5 to "Пт", 6 to "Сб", 7 to "Вс",
    )

    val MONTH_NAMES_GEN = listOf(
        "января", "февраля", "марта", "апреля", "мая", "июня",
        "июля", "августа", "сентября", "октября", "ноября", "декабря",
    )

    private val MONTH_NAMES_NOM = listOf(
        "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
        "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
    )

    private val MONTH_NAMES_SHORT = listOf(
        "янв", "фев", "мар", "апр", "май", "июн",
        "июл", "авг", "сен", "окт", "ноя", "дек",
    )

    private val EXAM_TYPES = setOf("Экзамен", "Зачёт", "Диф. зачёт", "Защита курсовой", "Консультация")
    val OVERRIDE_TYPES = listOf("", "Лекция", "Практика", "Лабораторная", "Семинар", "Информационный час", "Консультация")
    val FEEDBACK_TOPICS = listOf(
        "schedule" to "Ошибка в расписании",
        "app" to "Ошибка в приложении",
        "idea" to "Предложение",
        "question" to "Вопрос",
        "other" to "Другое",
    )

    val FAQ_ITEMS = listOf(
        "Что означают «над чертой» и «под чертой»?" to
            "Учебные недели в БТЭУ ПК чередуются. Одну неделю пары идут по верхней строке стабильного расписания, следующую — по нижней. Приложение само определяет тип недели по дате, поэтому переключать ничего не нужно.",
        "Почему на одну пару иногда две разные дисциплины?" to
            "В стабильном расписании встречаются замены с даты: например, «с 12.11.26» вместо прежнего предмета. Мы показываем только тот вариант, который действует на выбранную дату, и помечаем его отметкой «с …».",
        "Откуда берутся данные?" to
            "Источник — файлы стабильного расписания с bteu.by для двух факультетов: ФЭУ и ФКИФ. Данные встроены в приложение и работают полностью офлайн.",
        "Расписание не совпадает с сайтом" to
            "Деканат может менять расписание в течение семестра: переносы и замены появляются раньше, чем обновляется стабильное расписание. Всегда сверяйтесь с объявлениями кафедры или сайтом bteu.by.",
    )

    val EASTER_EGGS = listOf(
        EasterEggDef("winter-snowflake", "Зимняя снежинка"),
        EasterEggDef("winter-supernova", "Сверхновая снежинка"),
        EasterEggDef("profile-star", "Звезда профиля"),
        EasterEggDef("eighth-pair", "Восьмая пара"),
        EasterEggDef("semester-insider", "Секрет семестра"),
        EasterEggDef("explorer-route", "Маршрут исследователя"),
    )

    private val HOLIDAY_GREETINGS: Map<String, Pair<String, String>> = mapOf(
        "2026-12-01" to ("Декабрь официально вступил в свои права" to "Время доставать гирлянды, строить планы и постепенно переключаться на праздничное настроение. Пусть этот месяц будет особенно хорошим!"),
        "2026-12-02" to ("До Нового года становится ближе" to "Самое время начинать ждать маленькие чудеса, выбирать подарки и находить поводы для хорошего настроения."),
        "2026-12-03" to ("Пусть день будет чуточку теплее" to "За окном уже декабрь, а значит, самое время добавить немного уюта, доброты и праздничного настроения."),
        "2026-12-04" to ("Пятница уже на горизонте!" to "Пусть дела решаются быстрее, настроение становится лучше, а впереди ждёт приятный отдых."),
        "2026-12-05" to ("Выходные созданы для счастья" to "Желаем выспаться, отдохнуть от забот и провести этот день именно так, как хочется."),
        "2026-12-06" to ("Немного волшебства не помешает" to "Пусть сегодняшний день подарит приятные неожиданности и хотя бы одну причину улыбнуться."),
        "2026-12-07" to ("Новая неделя — новые возможности" to "Начинаем неделю с хороших мыслей. Пусть всё задуманное получается, а трудности оказываются не такими уж сложными."),
        "2026-12-08" to ("Декабрь набирает обороты" to "Праздник приближается, а вместе с ним — время приятных встреч, тёплых вечеров и новых впечатлений."),
        "2026-12-09" to ("Пора добавить немного уюта" to "Горячий напиток, любимая музыка и хорошее настроение — иногда для счастья нужно совсем немного."),
        "2026-12-10" to ("До праздника осталось совсем немного" to "Пусть каждый день декабря приносит что-то хорошее. Даже небольшие радости делают ожидание праздника особенным."),
        "2026-12-11" to ("Пятница, ты вовремя!" to "Желаем завершить все дела, отложить лишние переживания и встретить выходные с лёгкой головой."),
        "2026-12-12" to ("Время для маленьких радостей" to "Сегодня отличный повод уделить время себе, близким и всему тому, что действительно приносит удовольствие."),
        "2026-12-13" to ("Пусть всё складывается удачно" to "Желаем спокойного дня, приятных новостей и побольше поводов гордиться собой."),
        "2026-12-14" to ("Вторая половина декабря уже близко" to "Продолжаем двигаться к праздникам. Пусть эта неделя будет продуктивной, но не забывайте находить время для отдыха."),
        "2026-12-15" to ("Половина декабря позади!" to "Если ты ещё не почувствовал приближение праздника — самое время. До Нового года осталось совсем немного!"),
        "2026-12-16" to ("Добавляем немного волшебства" to "Пусть сегодняшний день будет наполнен приятными моментами, хорошими людьми и неожиданно удачными совпадениями."),
        "2026-12-17" to ("Праздничное настроение уже рядом" to "Самое время задуматься о планах на праздники и оставить немного места для спонтанных приключений."),
        "2026-12-18" to ("Пятница — маленький праздник" to "Ещё одна неделя позади! Желаем отлично провести выходные и набраться сил перед финальным рывком декабря."),
        "2026-12-19" to ("Пора замедлиться" to "Не обязательно успевать всё и сразу. Иногда лучший план на день — просто хорошо провести время."),
        "2026-12-20" to ("До Нового года — меньше двух недель!" to "Праздничная атмосфера становится всё ближе. Пусть ожидание Нового года будет таким же приятным, как сам праздник."),
        "2026-12-21" to ("Начинается последняя декабрьская неделя" to "Финальный этап перед праздниками! Желаем сил, хорошего настроения и успешного завершения всех дел."),
        "2026-12-22" to ("Праздник всё ближе" to "Самое время включить любимую зимнюю музыку, украсить пространство вокруг себя и немного помечтать."),
        "2026-12-23" to ("Осталось совсем чуть-чуть" to "Пусть предпраздничные хлопоты будут приятными, а каждый день приносит что-то хорошее."),
        "2026-12-24" to ("Время загадывать желания" to "Не бойся строить большие планы. Пусть впереди будет больше возможностей, ярких событий и счастливых моментов."),
        "2026-12-25" to ("Праздничное настроение на максимум" to "Желаем тепла, уюта и приятных встреч. Пусть сегодня найдётся время для того, что действительно важно."),
        "2026-12-26" to ("Последние выходные года" to "Самое время немного выдохнуть, вспомнить хорошие моменты уходящего года и насладиться атмосферой праздника."),
        "2026-12-27" to ("До Нового года четыре дня!" to "Планы почти готовы, настроение всё ближе к праздничному. Пусть последние дни года будут особенно приятными."),
        "2026-12-28" to ("Финишная прямая!" to "Совсем скоро начнётся новая глава. Желаем оставить позади всё лишнее и взять с собой только хорошее."),
        "2026-12-29" to ("Три дня до Нового года!" to "Пусть предпраздничная суета будет приятной, подарки найдут своих адресатов, а настроение не подводит."),
        "2026-12-30" to ("Завтра уже тот самый день" to "Последние приготовления, любимые люди рядом и ожидание чего-то нового. Пусть всё будет именно так, как хочется!"),
        "2026-12-31" to ("Ну что, дождались!" to "Пусть всё плохое останется в уходящем году, а новый принесёт побольше хороших новостей, ярких событий и счастливых моментов. С наступающим Новым годом!"),
        "2027-01-01" to ("С Новым 2027 годом!" to "Пусть этот год принесёт новые возможности, интересные знакомства, большие достижения и множество счастливых моментов. С праздником!"),
        "2027-01-02" to ("Пусть праздник продолжается" to "Желаем наслаждаться отдыхом, проводить время с близкими и не торопиться возвращаться в привычный ритм."),
        "2027-01-03" to ("Время для новых впечатлений" to "Пусть первые дни года будут наполнены улыбками, уютом и приятными событиями."),
        "2027-01-04" to ("Новый год — новые возможности" to "Необязательно менять всё сразу. Начни с небольших шагов, и пусть они приведут к чему-то большому."),
        "2027-01-05" to ("Побольше поводов улыбаться" to "Желаем, чтобы в новом году хороших новостей было больше, чем уведомлений, а приятные сюрпризы встречались чаще."),
        "2027-01-06" to ("Продолжаем наслаждаться праздниками" to "Пусть сегодняшний день подарит спокойствие, тепло и время для самых любимых занятий."),
        "2027-01-07" to ("Тепла, добра и уюта" to "Пусть рядом будут дорогие люди, дома царит уют, а в душе всегда остаётся место для радости."),
        "2027-01-08" to ("Праздники ещё не закончились" to "Наслаждайся оставшимися свободными днями, отдыхай и набирайся сил. Впереди ещё много интересного!"),
        "2027-01-09" to ("Сохраняем праздничное настроение" to "Даже когда праздники подходят к концу, хорошее настроение совершенно необязательно убирать вместе с ёлкой."),
        "2027-01-10" to ("До новых встреч, праздник!" to "Надеемся, праздники подарили тебе хорошие воспоминания. Пусть праздничное настроение останется с тобой, а впереди ждут только хорошие события!"),
    )

    fun minskNow(nowMillis: Long = System.currentTimeMillis()): LocalDateTime {
        return Instant.ofEpochMilli(nowMillis)
            .atOffset(ZoneOffset.ofHours(MINSK_OFFSET_HOURS))
            .toLocalDateTime()
    }

    fun toIso(date: LocalDate): String = date.toString()

    fun parseIsoOrNull(iso: String?): LocalDate? {
        if (iso.isNullOrBlank()) return null
        return runCatching { LocalDate.parse(iso) }.getOrNull()
    }

    fun fromIso(iso: String): LocalDate =
        parseIsoOrNull(iso) ?: minskNow().toLocalDate()

    fun isoWeekday(date: LocalDate): Int = date.dayOfWeek.value // Mon=1..Sun=7

    fun daysBetween(fromIso: String, toIso: String): Int {
        val f = parseIsoOrNull(fromIso) ?: return 0
        val t = parseIsoOrNull(toIso) ?: return 0
        return ChronoUnit.DAYS.between(f, t).toInt()
    }

    fun resolveWeekType(
        iso: String,
        weekCalendar: Map<String, List<List<String>>>,
        semesterStart: String = "2026-09-14",
    ): String {
        for ((weekType, ranges) in weekCalendar) {
            for (range in ranges) {
                if (range.size >= 2 && iso >= range[0] && iso <= range[1]) return weekType
            }
        }
        val weeks = Math.floorDiv(daysBetween(semesterStart, iso), 7)
        return if (Math.floorMod(weeks, 2) == 0) "над чертой" else "под чертой"
    }

    private fun RawLesson.toLessonItem(): LessonItem = LessonItem(
        pair = pair,
        start = start,
        end = end.ifBlank { null },
        subject = subject,
        type = type,
        room = room,
        teacher = teacher,
        from = from,
        lang = lang,
        subgroup = subgroup,
    )

    fun pickVariant(variants: List<LessonItem>, iso: String): LessonItem? {
        if (variants.isEmpty()) return null
        if (variants.size == 1) return variants.first().copy(variantCount = 1)

        val comparator = Comparator<LessonItem> { a, b ->
            val af = a.from ?: ""
            val bf = b.from ?: ""
            if (af != bf) af.compareTo(bf)
            else (if (a.curriculum) 1 else 0).compareTo(if (b.curriculum) 1 else 0)
        }

        val count = variants.size
        val started = variants.filter { !it.from.isNullOrBlank() && it.from <= iso }.sortedWith(comparator)
        if (started.isNotEmpty()) return started.last().copy(variantCount = count)

        val undated = variants.firstOrNull { it.from.isNullOrBlank() }
        if (undated != null) return undated.copy(variantCount = count)

        return (variants.filter { !it.from.isNullOrBlank() }.minWithOrNull(comparator) ?: variants.first())
            .copy(variantCount = count)
    }

    fun resolveLessons(lessons: List<LessonItem>, iso: String): List<LessonItem> {
        val byPair = linkedMapOf<Int, MutableList<LessonItem>>()
        for (lesson in lessons) {
            val key = lesson.pair ?: Int.MAX_VALUE
            byPair.getOrPut(key) { mutableListOf() }.add(lesson)
        }
        return byPair.entries
            .sortedBy { it.key }
            .mapNotNull { (_, list) -> pickVariant(list, iso) }
    }

    fun filterByLanguage(lessons: List<LessonItem>, lang: String?): List<LessonItem> =
        lessons.filter { it.lang.isNullOrBlank() || (!lang.isNullOrBlank() && it.lang == lang) }

    fun languagesOf(data: ScheduleData, groupName: String?): List<Pair<String, String>> {
        val codes = data.groups[groupName]?.languages.orEmpty()
        return codes.map { code -> code to (data.languages[code] ?: code) }
    }

    fun langLabel(data: ScheduleData, code: String?): String? {
        if (code.isNullOrBlank()) return null
        return data.languages[code] ?: code
    }

    fun sessionLessons(group: GroupData, iso: String): List<LessonItem> =
        group.sessions
            .filter { it.date == iso }
            .sortedBy { it.start }
            .mapIndexed { idx, item ->
                LessonItem(
                    pair = idx + 1,
                    subject = item.subject,
                    type = item.type,
                    room = item.room,
                    teacher = item.teacher,
                    start = item.start,
                    end = item.end.ifBlank { null },
                    from = item.date,
                    session = true,
                )
            }

    fun curriculumLessons(group: GroupData, iso: String): List<LessonItem> =
        group.curriculum
            .filter { it.date == iso }
            .sortedBy { it.start }
            .map { item ->
                LessonItem(
                    pair = item.pair,
                    subject = item.subject,
                    type = item.type,
                    room = item.room,
                    teacher = item.teacher,
                    subgroup = item.subgroup,
                    start = item.start,
                    end = item.end.ifBlank { null },
                    from = item.date,
                    curriculum = true,
                )
            }

    fun examLessons(group: GroupData, iso: String): List<LessonItem> =
        group.exams
            .filter { it.date == iso }
            .sortedBy { it.start }
            .map { item ->
                LessonItem(
                    exam = true,
                    pair = null,
                    subject = item.subject,
                    type = item.type ?: "Зачёт",
                    room = item.room,
                    teacher = item.teacher,
                    start = item.start,
                    end = null,
                )
            }

    fun scheduleFor(
        data: ScheduleData,
        groupName: String?,
        iso: String,
        lang: String? = null,
    ): DayScheduleResult {
        val group = groupName?.let { data.groups[it] }
            ?: return DayScheduleResult(null, emptyList(), emptyList(), false)

        val semesterStart = data.meta.semesterStart.ifBlank { "2026-09-14" }
        val weekType = resolveWeekType(iso, data.weekCalendar, semesterStart)
        val weekday = isoWeekday(fromIso(iso))

        if (weekday == 7) {
            return DayScheduleResult(
                weekType = weekType,
                lessons = resolveLessons(sessionLessons(group, iso) + curriculumLessons(group, iso), iso),
                exams = examLessons(group, iso),
                isWeekend = true,
            )
        }

        val regular = group.weeks[weekType]?.get(weekday.toString()).orEmpty().map { it.toLessonItem() }
        val raw = filterByLanguage(regular, lang) + sessionLessons(group, iso) + curriculumLessons(group, iso)
        return DayScheduleResult(
            weekType = weekType,
            lessons = resolveLessons(raw, iso),
            exams = examLessons(group, iso),
            isWeekend = false,
        )
    }

    /**
     * Computes day dot counts and exam flags for every visible cell of a 6-row month calendar grid.
     */
    fun computeMonthMarks(
        data: ScheduleData,
        groupName: String?,
        langCode: String?,
        overrides: List<PersonalOverride>,
        month: YearMonth,
    ): Map<String, CalendarDayMark> {
        if (groupName == null) return emptyMap()
        val first = month.atDay(1)
        val lead = first.dayOfWeek.value - 1
        val gridStart = first.minusDays(lead.toLong())
        val map = LinkedHashMap<String, CalendarDayMark>(42)
        for (i in 0 until 42) {
            val d = gridStart.plusDays(i.toLong())
            val iso = toIso(d)
            val base = scheduleFor(data, groupName, iso, langCode)
            val merged = applyOverrides(base.lessons, iso, base.weekType, overrides, groupName)
            map[iso] = CalendarDayMark(
                pairCount = merged.size,
                hasExam = base.exams.isNotEmpty(),
            )
        }
        return map
    }

    // --- Personal Overrides ---
    private fun norm(v: String?): String = (v ?: "").trim().lowercase().replace(Regex("\\s+"), " ")

    fun lessonKey(lesson: LessonItem): String =
        listOf(
            lesson.pair?.toString() ?: "",
            norm(lesson.subject),
            norm(lesson.type),
            norm(lesson.subgroup),
            lesson.lang ?: "",
        ).joinToString("|")

    private fun scopePriority(scope: String): Int = when (scope) {
        "date" -> 3
        "series" -> 2
        else -> 1
    }

    fun overrideScopeLabel(scope: OverrideScope, iso: String, weekType: String?): String {
        val d = fromIso(iso)
        val weekdayAcc = DAY_NAMES_ACCUSATIVE[isoWeekday(d)] ?: "этим дням"
        return when (scope) {
            OverrideScope.DATE -> "Только ${formatShortDate(iso)}"
            OverrideScope.SERIES -> if (!weekType.isNullOrBlank()) "По $weekdayAcc на неделе «$weekType»" else "По $weekdayAcc этой серии"
            OverrideScope.WEEKDAY -> "По $weekdayAcc, на обеих неделях"
        }
    }

    fun overrideScopeText(item: PersonalOverride): String {
        val weekdayAcc = DAY_NAMES_ACCUSATIVE[item.weekday] ?: "выбранным дням"
        return when (item.scope) {
            "date" -> item.date?.let { "Только ${formatShortDate(it)}" } ?: "Только один день"
            "series" -> if (!item.weekType.isNullOrBlank()) "По $weekdayAcc («${item.weekType}»)" else "По $weekdayAcc"
            else -> "По $weekdayAcc (обе недели)"
        }
    }

    private fun matchScope(item: PersonalOverride, iso: String, weekday: Int, weekType: String?): Boolean =
        when (item.scope) {
            "date" -> item.date == iso
            "series" -> item.weekday == weekday && !weekType.isNullOrBlank() && item.weekType == weekType
            else -> item.weekday == weekday
        }

    fun applyOverrides(
        lessons: List<LessonItem>,
        iso: String,
        weekType: String?,
        overrides: List<PersonalOverride>,
        group: String?,
    ): List<LessonItem> {
        if (group.isNullOrBlank()) return lessons
        val weekday = isoWeekday(fromIso(iso))
        val matching = overrides.filter { it.group == group && matchScope(it, iso, weekday, weekType) }
        val out = mutableListOf<LessonItem>()

        for (lesson in lessons) {
            val key = lessonKey(lesson)
            val top = matching
                .filter { it.kind != "add" && it.key == key }
                .maxByOrNull { scopePriority(it.scope) }
            if (top != null && top.kind == "hide") continue
            if (top != null) {
                val f = top.fields
                out.add(
                    lesson.copy(
                        pair = f.pair ?: lesson.pair,
                        subject = f.subject?.ifBlank { null } ?: lesson.subject,
                        type = when (f.type) { null -> lesson.type; "" -> null; else -> f.type },
                        room = when (f.room) { null -> lesson.room; "" -> null; else -> f.room },
                        teacher = when (f.teacher) { null -> lesson.teacher; "" -> null; else -> f.teacher },
                        start = f.start?.ifBlank { null } ?: lesson.start,
                        end = when (f.end) { null -> lesson.end; "" -> null; else -> f.end },
                        edited = true,
                        ovKey = key,
                        ovId = top.id,
                        orig = lesson,
                    )
                )
            } else {
                out.add(lesson.copy(ovKey = key))
            }
        }

        for (item in matching) {
            if (item.kind != "add") continue
            val f = item.fields
            out.add(
                LessonItem(
                    pair = f.pair,
                    start = f.start ?: "",
                    end = f.end?.ifBlank { null },
                    subject = f.subject ?: "Пара",
                    type = f.type?.ifBlank { null },
                    room = f.room?.ifBlank { null },
                    teacher = f.teacher?.ifBlank { null },
                    custom = true,
                    edited = true,
                    ovKey = "add:${item.id}",
                    ovId = item.id,
                )
            )
        }

        return out.sortedWith(
            compareBy<LessonItem>(
                { if (it.start.isNotBlank()) minutesOf(it.start) else Int.MAX_VALUE },
                { it.pair ?: 0 },
            )
        )
    }

    // --- Session & Assessments ---
    private val RU_LOCALE = Locale("ru", "RU")

    private fun sessionEventCategory(item: ExamItem): SessionFilter? {
        val type = (item.type ?: "Зачёт").lowercase(RU_LOCALE)
        if ("экзамен" in type) return SessionFilter.EXAMS
        if ("зачёт" in type || "зачет" in type || "защит" in type) return SessionFilter.CREDITS
        return null
    }

    private fun sessionTeacherKey(value: String?): String =
        (value ?: "").lowercase(RU_LOCALE).replace(Regex("[^a-zа-яё0-9]"), "")

    private fun consultationTargetCategory(item: ExamItem, sorted: List<ExamItem>): SessionFilter? {
        val currentMoment = "${item.date} ${item.start.ifBlank { "00:00" }}"
        val futureAssessments = sorted.filter { candidate ->
            sessionEventCategory(candidate) != null &&
                "${candidate.date} ${candidate.start.ifBlank { "00:00" }}" > currentMoment
        }
        val tKey = sessionTeacherKey(item.teacher)
        if (tKey.isNotBlank()) {
            val sameTeacher = futureAssessments.firstOrNull { candidate ->
                sessionTeacherKey(candidate.teacher) == tKey && daysBetween(item.date, candidate.date) <= 14
            }
            if (sameTeacher != null) return sessionEventCategory(sameTeacher)
        }
        val nearest = futureAssessments.firstOrNull()
        if (nearest != null && daysBetween(item.date, nearest.date) <= 3) {
            return sessionEventCategory(nearest)
        }
        return null
    }

    fun filterSessionEvents(items: List<ExamItem>, filter: SessionFilter): List<ExamItem> {
        val sorted = items.sortedBy { "${it.date} ${it.start}" }
        if (filter == SessionFilter.ALL) return sorted
        return sorted.filter { item ->
            val category = sessionEventCategory(item)
            if (category != null) return@filter category == filter
            if ((item.type ?: "").lowercase(RU_LOCALE) != "консультация") return@filter false
            consultationTargetCategory(item, sorted) == filter
        }
    }

    // --- Time & Academic Hours ---
    fun minutesOf(hhmm: String?): Int {
        if (hhmm.isNullOrBlank()) return 0
        val parts = hhmm.split(":")
        val h = parts.getOrNull(0)?.toIntOrNull() ?: 0
        val m = parts.getOrNull(1)?.toIntOrNull() ?: 0
        return h * 60 + m
    }

    private fun clockOf(total: Int): String {
        val h = Math.floorMod(total / 60, 24)
        val m = Math.floorMod(total, 60)
        return "%02d:%02d".format(h, m)
    }

    fun formatMinutes(total: Int): String {
        val n = max(0, total)
        if (n < 60) return "$n мин"
        val h = n / 60
        val m = n % 60
        return if (m > 0) "$h ч $m мин" else "$h ч"
    }

    fun pairHours(start: String, end: String): List<AcademicHourSegment> {
        val s = minutesOf(start)
        val e = minutesOf(end)
        if (s + 2 * HOUR_MINUTES + SHORT_BREAK_MINUTES != e) {
            return listOf(AcademicHourSegment(1, 1, start, end, s, e))
        }
        val secondStart = s + HOUR_MINUTES + SHORT_BREAK_MINUTES
        return listOf(
            AcademicHourSegment(1, 2, start, clockOf(s + HOUR_MINUTES), s, s + HOUR_MINUTES),
            AcademicHourSegment(2, 2, clockOf(secondStart), end, secondStart, e),
        )
    }

    fun dayTimeline(calls: List<CallSlot>): List<TimelineSegment> {
        val segments = mutableListOf<TimelineSegment>()
        calls.forEachIndexed { index, call ->
            val hours = pairHours(call.start, call.end)
            hours.forEachIndexed { k, h ->
                segments.add(TimelineSegment("hour", call.pair, h.n, h.of, h.start, h.end, h.fromMinutes, h.toMinutes))
                if (k == 0 && hours.size == 2) {
                    segments.add(TimelineSegment("short", call.pair, start = h.end, end = hours[1].start, fromMinutes = h.toMinutes, toMinutes = hours[1].fromMinutes))
                }
            }
            val next = calls.getOrNull(index + 1)
            if (next != null && minutesOf(next.start) > minutesOf(call.end)) {
                segments.add(TimelineSegment("gap", null, start = call.end, end = next.start, fromMinutes = minutesOf(call.end), toMinutes = minutesOf(next.start)))
            }
        }
        return segments
    }

    fun timelineNow(segments: List<TimelineSegment>, now: LocalDateTime): TimelineNowState {
        val minutes = now.hour * 60 + now.minute
        val first = segments.firstOrNull()
        val last = segments.lastOrNull()
        val current = segments.firstOrNull { minutes >= it.fromMinutes && minutes < it.toMinutes }
        val next = segments.firstOrNull { it.fromMinutes > minutes }
        val progress = if (first != null && last != null && last.toMinutes > first.fromMinutes) {
            ((minutes - first.fromMinutes).toFloat() / (last.toMinutes - first.fromMinutes)).coerceIn(0f, 1f)
        } else 0f
        return TimelineNowState(
            minutes = minutes,
            current = current,
            next = next,
            progress = progress,
            beforeStart = first != null && minutes < first.fromMinutes,
            afterEnd = last != null && minutes >= last.toMinutes,
            leftMinutes = current?.let { it.toMinutes - minutes } ?: 0,
        )
    }

    fun timelineStatus(now: TimelineNowState): String? {
        if (now.beforeStart) return null
        if (now.afterEnd) return "Занятия окончены"
        val c = now.current ?: return null
        return when (c.kind) {
            "hour" -> {
                val name = if (c.of == 2) "${c.n}-й академический час" else "Пара"
                "$name · осталось ${formatMinutes(now.leftMinutes)}"
            }
            "short" -> "Перемена $SHORT_BREAK_MINUTES мин · ещё ${formatMinutes(now.leftMinutes)}"
            else -> "Перерыв · до пары ${formatMinutes(now.leftMinutes)}"
        }
    }

    fun groupSlots(items: List<LessonItem>): List<LessonSlot> {
        val slots = mutableListOf<LessonSlot>()
        for (item in items) {
            val last = slots.lastOrNull()
            if (last != null && last.start == item.start) {
                val updatedItems = last.items + item
                val end = if (!item.end.isNullOrBlank() && (last.end.isBlank() || minutesOf(item.end) > minutesOf(last.end))) item.end else last.end
                slots[slots.lastIndex] = last.copy(end = end, items = updatedItems)
            } else {
                slots.add(LessonSlot(item.start, item.end ?: "", listOf(item)))
            }
        }
        return slots
    }

    fun classifyGapLabel(gapMinutes: Int): String = when {
        gapMinutes >= 60 -> "Окно ${formatMinutes(gapMinutes)}"
        gapMinutes >= 25 -> "Большой перерыв ${formatMinutes(gapMinutes)}"
        else -> "Перерыв ${formatMinutes(gapMinutes)}"
    }

    fun weekTimeBounds(days: List<DayScheduleResult>): Pair<Int, Int> {
        var minStart = Int.MAX_VALUE
        var maxEnd = Int.MIN_VALUE
        for (day in days) {
            for (l in day.lessons) {
                if (l.start.isBlank()) continue
                val s = minutesOf(l.start)
                val e = if (!l.end.isNullOrBlank()) minutesOf(l.end) else s + 95
                if (s < minStart) minStart = s
                if (e > maxEnd) maxEnd = e
            }
        }
        return if (minStart < maxEnd) {
            minStart to maxEnd
        } else {
            minutesOf("08:30") to minutesOf("15:40")
        }
    }

    // --- Teachers ---
    private val LATIN_TO_CYR = mapOf(
        'C' to 'С', 'A' to 'А', 'B' to 'В', 'E' to 'Е', 'H' to 'Н', 'K' to 'К', 'M' to 'М',
        'O' to 'О', 'P' to 'Р', 'T' to 'Т', 'X' to 'Х',
        'c' to 'с', 'a' to 'а', 'e' to 'е', 'o' to 'о', 'p' to 'р', 'x' to 'х', 'y' to 'у',
    )
    private val NAME_REGEX = Regex("([А-ЯЁA-Z][а-яёa-z-]+)\\s+([А-ЯЁA-Z])\\.(?:\\s*([А-ЯЁA-Z])\\.)?")

    fun teacherKey(surname: String, first: String, second: String?): String {
        val raw = "$surname $first${second.orEmpty()}"
        return buildString {
            for (ch in raw) append(LATIN_TO_CYR[ch] ?: ch)
        }.lowercase(RU_LOCALE).replace('ё', 'е')
    }

    fun teacherParts(raw: String?): List<TeacherTextPart> {
        val text = raw ?: return emptyList()
        val parts = mutableListOf<TeacherTextPart>()
        var last = 0
        for (match in NAME_REGEX.findAll(text)) {
            if (match.range.first > last) parts.add(TeacherTextPart(text.substring(last, match.range.first)))
            val surname = match.groupValues[1]
            val f = match.groupValues[2]
            val s = match.groupValues.getOrNull(3)?.takeIf { it.isNotEmpty() }
            parts.add(TeacherTextPart(match.value, teacherKey(surname, f, s)))
            last = match.range.last + 1
        }
        if (last < text.length) parts.add(TeacherTextPart(text.substring(last)))
        return parts
    }

    fun teacherKeys(raw: String?): List<String> =
        teacherParts(raw).mapNotNull { it.key }.distinct()

    fun teacherDay(data: ScheduleData, key: String, iso: String): List<TeacherItem> {
        val weekType = resolveWeekType(iso, data.weekCalendar, data.meta.semesterStart.ifBlank { "2026-09-14" })
        val weekday = isoWeekday(fromIso(iso))
        val found = linkedMapOf<String, Pair<TeacherItem, MutableSet<String>>>()

        fun add(groupName: String, lesson: LessonItem?) {
            if (lesson == null || lesson.teacher.isNullOrBlank()) return
            if (key !in teacherKeys(lesson.teacher)) return
            val id = listOf(lesson.start, lesson.end ?: "", lesson.subject, lesson.type ?: "", lesson.room ?: "").joinToString("|")
            val existing = found[id]
            if (existing == null) {
                found[id] = TeacherItem(
                    start = lesson.start,
                    end = lesson.end,
                    pair = lesson.pair,
                    subject = lesson.subject,
                    type = lesson.type,
                    room = lesson.room,
                    lang = lesson.lang,
                    exam = lesson.exam,
                    groups = emptyList(),
                ) to linkedSetOf(groupName)
            } else {
                existing.second.add(groupName)
            }
        }

        for ((name, group) in data.groups) {
            val regular = if (weekday == 7) emptyList() else group.weeks[weekType]?.get(weekday.toString()).orEmpty().map { it.toLessonItem() }
            val raw = regular + sessionLessons(group, iso) + curriculumLessons(group, iso)
            val slots = linkedMapOf<String, MutableList<LessonItem>>()
            for (l in raw) {
                val slot = "${l.pair}|${l.lang ?: ""}|${l.subgroup ?: ""}"
                slots.getOrPut(slot) { mutableListOf() }.add(l)
            }
            for ((_, variants) in slots) add(name, pickVariant(variants, iso))
            for (exam in examLessons(group, iso)) add(name, exam)
        }

        return found.values
            .map { (item, groups) -> item.copy(groups = groups.sorted()) }
            .sortedWith(compareBy({ it.start }, { it.subject }))
    }

    fun teacherRange(data: ScheduleData, key: String, startIso: String, days: Int = 7): List<TeacherDaySchedule> {
        val start = fromIso(startIso)
        return (0 until days).map { offset ->
            val iso = toIso(start.plusDays(offset.toLong()))
            TeacherDaySchedule(iso, teacherDay(data, key, iso))
        }
    }

    // --- Group Search (forgiving Latin/Cyrillic/hyphens) ---
    private val SEARCH_LAT_MAP = mapOf(
        'A' to 'А', 'B' to 'В', 'C' to 'С', 'E' to 'Е', 'H' to 'Н', 'K' to 'К',
        'M' to 'М', 'O' to 'О', 'P' to 'Р', 'T' to 'Т', 'X' to 'Х', 'Y' to 'У', 'Z' to 'З',
    )

    fun searchKey(raw: String): String {
        val upper = raw.uppercase(RU_LOCALE).replace(Regex("[\\s\\-—–]+"), "")
        return buildString {
            for (ch in upper) append(SEARCH_LAT_MAP[ch] ?: ch)
        }
    }

    fun courseOf(groupName: String): Int {
        val m = Regex("(\\d)").find(groupName)
        return m?.groupValues?.get(1)?.toIntOrNull() ?: 1
    }

    // --- Formatting & Helpers ---
    fun typeTone(type: String?): LessonTone = when {
        type in EXAM_TYPES -> LessonTone.EXAM
        type == "Лекция" -> LessonTone.LECTURE
        type == "Информационный час" -> LessonTone.INFO
        else -> LessonTone.PRACTICE
    }

    fun pluralize(count: Int, one: String, few: String, many: String): String {
        val mod10 = count % 10
        val mod100 = count % 100
        return when {
            mod10 == 1 && mod100 != 11 -> one
            mod10 in 2..4 && mod100 !in 12..14 -> few
            else -> many
        }
    }

    fun pairsLabel(count: Int): String = "$count ${pluralize(count, "пара", "пары", "пар")}"
    fun eventsLabel(count: Int): String = "$count ${pluralize(count, "событие", "события", "событий")}"
    fun groupsLabel(count: Int): String = "$count ${pluralize(count, "группа", "группы", "групп")}"

    fun formatShortDate(iso: String): String {
        val parts = iso.split("-")
        return if (parts.size == 3) "${parts[2]}.${parts[1]}.${parts[0].takeLast(2)}" else iso
    }

    fun formatDateLong(date: LocalDate): String = "${date.dayOfMonth} ${MONTH_NAMES_GEN[date.monthValue - 1]}"
    fun formatUpdatedAt(raw: String?): String {
        val clean = raw?.trim().orEmpty()
        if (clean.isBlank()) return "актуальная"
        val datePart = clean.substringBefore('T').take(10)
        val parsed = parseIsoOrNull(datePart) ?: return clean
        return "${parsed.dayOfMonth} ${MONTH_NAMES_GEN[parsed.monthValue - 1]} ${parsed.year}"
    }
    fun formatMonthGenitiveCap(date: LocalDate): String =
        MONTH_NAMES_GEN[date.monthValue - 1].replaceFirstChar { it.titlecase(RU_LOCALE) }
    fun formatMonthShort(date: LocalDate): String = MONTH_NAMES_SHORT[date.monthValue - 1]
    fun formatMonthTitle(year: Int, month: Int): String = "${MONTH_NAMES_NOM[month - 1]} $year"

    fun formatWeekRange(monday: LocalDate, saturday: LocalDate): String =
        if (monday.monthValue == saturday.monthValue) {
            "${monday.dayOfMonth} — ${saturday.dayOfMonth} ${MONTH_NAMES_GEN[saturday.monthValue - 1]}"
        } else {
            "${formatDateLong(monday)} — ${formatDateLong(saturday)}"
        }

    fun relativeDayLabel(iso: String, today: LocalDate): String = when (iso) {
        toIso(today) -> "Сегодня"
        toIso(today.plusDays(1)) -> "Завтра"
        toIso(today.minusDays(1)) -> "Вчера"
        else -> DAY_SHORT[isoWeekday(fromIso(iso))] ?: ""
    }

    fun untilLabel(targetIso: String, todayIso: String): String {
        val diff = daysBetween(todayIso, targetIso)
        return when {
            diff < 0 -> "Прошло"
            diff == 0 -> "Сегодня"
            diff == 1 -> "Завтра"
            diff == 2 -> "Послезавтра"
            else -> "Через $diff ${pluralize(diff, "день", "дня", "дней")}"
        }
    }

    fun holidayState(now: LocalDateTime = minskNow()): HolidayGreetingState? {
        val key = toIso(now.toLocalDate())
        if (key < "2026-12-01" || key > "2027-01-10") return null
        val pair = HOLIDAY_GREETINGS[key] ?: return null
        val (num, label) = when {
            key == "2026-12-31" -> "" to "Сегодня Новый год!"
            key < "2026-12-31" -> {
                val days = daysBetween(key, "2027-01-01")
                days.toString() to "${pluralize(days, "день", "дня", "дней")} до Нового года"
            }
            else -> "2027" to ""
        }
        val extra = if (key < "2026-12-31" && daysBetween(key, "2027-01-01") <= 7) {
            "Осталась неделя: самое время для последних подарков"
        } else ""
        val variant = when {
            key == "2026-12-31" -> "ny-eve"
            key == "2027-01-01" -> "ny-day"
            key < "2026-12-12" -> "snow"
            key < "2026-12-22" -> "gold"
            key < "2026-12-31" -> "festive"
            else -> "calm"
        }
        return HolidayGreetingState(key, pair.first, pair.second, num, label, extra, variant)
    }

    private val overridesJson = Json {
        // Preserve the portable format marker and version in exported JSON.
        encodeDefaults = true
        ignoreUnknownKeys = true
        isLenient = true
        prettyPrint = true
    }

    fun exportOverridesJson(
        overrides: List<PersonalOverride>,
        group: String? = null,
    ): String {
        val filtered = if (!group.isNullOrBlank()) overrides.filter { it.group == group } else overrides
        val payload = PortableOverridesPayload(
            format = "unic-overrides-v1",
            version = 1,
            exportedAt = System.currentTimeMillis(),
            group = group,
            items = filtered,
        )
        return overridesJson.encodeToString(payload)
    }

    fun importOverridesJson(
        existing: List<PersonalOverride>,
        jsonString: String,
        targetGroup: String? = null,
    ): OverrideImportResult {
        if (jsonString.isBlank()) return OverrideImportResult(false, existing, 0, 0, "Пустой JSON")
        val payload = runCatching {
            overridesJson.decodeFromString<PortableOverridesPayload>(jsonString)
        }.getOrNull() ?: return OverrideImportResult(false, existing, 0, 0, "Некорректный формат")

        var imported = 0
        var skipped = 0
        val map = existing.associateBy { it.id }.toMutableMap()

        for (item in payload.items) {
            if (!targetGroup.isNullOrBlank() && item.group != targetGroup) {
                skipped++
                continue
            }
            if (item.id.isBlank() || item.group.isBlank()) {
                skipped++
                continue
            }
            if (map.size >= 300 && !map.containsKey(item.id)) {
                skipped++
                continue
            }
            map[item.id] = item
            imported++
        }
        return OverrideImportResult(true, map.values.toList(), imported, skipped, null)
    }
}
