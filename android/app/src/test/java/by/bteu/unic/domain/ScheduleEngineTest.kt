package by.bteu.unic.domain

import by.bteu.unic.model.CallSlot
import by.bteu.unic.model.LessonItem
import by.bteu.unic.model.OverrideFields
import by.bteu.unic.model.PersonalOverride
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

class ScheduleEngineTest {

    @Test
    fun minutesOf_parsesValidTime() {
        assertEquals(9 * 60, ScheduleEngine.minutesOf("09:00"))
        assertEquals(10 * 60 + 35, ScheduleEngine.minutesOf("10:35"))
        assertEquals(21 * 60 + 50, ScheduleEngine.minutesOf("21:50"))
    }

    @Test
    fun minutesOf_handlesBoundaryAndInvalid() {
        assertEquals(0, ScheduleEngine.minutesOf(""))
        assertEquals(0, ScheduleEngine.minutesOf(null))
        assertEquals(0, ScheduleEngine.minutesOf("invalid"))
    }

    @Test
    fun daysBetween_computesAccurateDifference() {
        assertEquals(0, ScheduleEngine.daysBetween("2026-12-14", "2026-12-14"))
        assertEquals(1, ScheduleEngine.daysBetween("2026-12-14", "2026-12-15"))
        assertEquals(7, ScheduleEngine.daysBetween("2026-12-07", "2026-12-14"))
        assertEquals(-1, ScheduleEngine.daysBetween("2026-12-15", "2026-12-14"))
    }

    @Test
    fun resolveWeekType_respectsCalendarRangesAndFallback() {
        val calendar = mapOf(
            "над чертой" to listOf(listOf("2026-12-07", "2026-12-13")),
            "под чертой" to listOf(listOf("2026-12-14", "2026-12-20")),
        )
        assertEquals("над чертой", ScheduleEngine.resolveWeekType("2026-12-09", calendar))
        assertEquals("под чертой", ScheduleEngine.resolveWeekType("2026-12-14", calendar))
        assertEquals("под чертой", ScheduleEngine.resolveWeekType("2026-12-20", calendar))
    }

    @Test
    fun pairHours_splitsStandardPairIntoTwoAcademicHours() {
        val hours = ScheduleEngine.pairHours("09:00", "10:35")
        assertEquals(2, hours.size)
        assertEquals("09:00", hours[0].start)
        assertEquals("09:45", hours[0].end)
        assertEquals("09:50", hours[1].start)
        assertEquals("10:35", hours[1].end)
    }

    @Test
    fun timelineNow_distinguishesClassAndBreak() {
        val calls = listOf(
            CallSlot(pair = 1, start = "09:00", end = "10:35"),
            CallSlot(pair = 2, start = "10:50", end = "12:25"),
        )
        val timeline = ScheduleEngine.dayTimeline(calls)

        val duringClass = ScheduleEngine.timelineNow(
            timeline,
            LocalDate.of(2026, 12, 14).atTime(9, 20),
        )
        assertEquals("hour", duringClass.current?.kind)
        assertEquals(25, duringClass.leftMinutes)

        val duringBreak = ScheduleEngine.timelineNow(
            timeline,
            LocalDate.of(2026, 12, 14).atTime(10, 40),
        )
        assertEquals("gap", duringBreak.current?.kind)
    }

    @Test
    fun pickVariant_prioritizesLaterEffectiveDate() {
        val variants = listOf(
            LessonItem(pair = 1, subject = "Базовый курс", start = "09:00"),
            LessonItem(pair = 1, subject = "Продвинутый курс", start = "09:00", from = "2026-09-24"),
            LessonItem(pair = 1, subject = "Специальный курс", start = "09:00", from = "2026-11-01"),
        )

        assertEquals("Базовый курс", ScheduleEngine.pickVariant(variants, "2026-09-20")?.subject)
        assertEquals("Продвинутый курс", ScheduleEngine.pickVariant(variants, "2026-10-15")?.subject)
        assertEquals("Специальный курс", ScheduleEngine.pickVariant(variants, "2026-12-14")?.subject)
    }

    @Test
    fun applyOverrides_replacesLessonAndHidesCancelled() {
        val baseLessons = listOf(
            LessonItem(pair = 1, subject = "Экономика", type = "Лекция", room = "1-10", start = "09:00", end = "10:35"),
            LessonItem(pair = 2, subject = "Статистика", type = "Практика", room = "2-15", start = "10:50", end = "12:25"),
        )
        val overrides = listOf(
            PersonalOverride(
                id = "ov-1",
                group = "А-11",
                kind = "edit",
                scope = "date",
                date = "2026-12-14",
                weekday = 1,
                key = ScheduleEngine.lessonKey(baseLessons[0]),
                fields = OverrideFields(subject = "Мировая экономика", room = "3-20"),
            ),
            PersonalOverride(
                id = "ov-2",
                group = "А-11",
                kind = "hide",
                scope = "date",
                date = "2026-12-14",
                weekday = 1,
                key = ScheduleEngine.lessonKey(baseLessons[1]),
            ),
        )

        val merged = ScheduleEngine.applyOverrides(baseLessons, "2026-12-14", "под чертой", overrides, "А-11")
        assertEquals(1, merged.size)
        assertEquals("Мировая экономика", merged[0].subject)
        assertEquals("3-20", merged[0].room)
        assertTrue(merged[0].edited)
    }

    @Test
    fun applyOverrides_clearsFieldOnEmptyString() {
        val baseLesson = LessonItem(
            pair = 1,
            subject = "Математика",
            type = "Лекция",
            room = "1-13",
            teacher = "Кузменкова И.А.",
            start = "09:00",
            end = "10:35",
        )
        val override = PersonalOverride(
            id = "ov-clear",
            group = "А-11",
            kind = "edit",
            scope = "date",
            date = "2026-12-14",
            weekday = 1,
            key = ScheduleEngine.lessonKey(baseLesson),
            fields = OverrideFields(room = "", teacher = null),
        )

        val merged = ScheduleEngine.applyOverrides(
            listOf(baseLesson),
            "2026-12-14",
            "под чертой",
            listOf(override),
            "А-11",
        )
        assertEquals(1, merged.size)
        assertNull(merged[0].room)
        assertEquals("Кузменкова И.А.", merged[0].teacher)
    }
}
