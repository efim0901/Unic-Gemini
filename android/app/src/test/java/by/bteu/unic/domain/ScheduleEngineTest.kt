package by.bteu.unic.domain

import by.bteu.unic.model.CallItem
import by.bteu.unic.model.LessonItem
import by.bteu.unic.model.PersonalOverride
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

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
            "под чертой" to listOf(listOf("2026-12-14", "2026-12-20"))
        )
        assertEquals("над чертой", ScheduleEngine.resolveWeekType("2026-12-09", calendar))
        assertEquals("под чертой", ScheduleEngine.resolveWeekType("2026-12-14", calendar))
        assertEquals("под чертой", ScheduleEngine.resolveWeekType("2026-12-20", calendar))
    }

    @Test
    fun currentPair_returnsActivePairOnHalfOpenInterval() {
        val calls = listOf(
            CallItem(pair = 1, start = "09:00", end = "10:35", breakDuration = "15 мин"),
            CallItem(pair = 2, start = "10:50", end = "12:25", breakDuration = "30 мин")
        )
        val at0900 = LocalDate.of(2026, 12, 14).atTime(9, 0)
        val at1034 = LocalDate.of(2026, 12, 14).atTime(10, 34)
        val at1035 = LocalDate.of(2026, 12, 14).atTime(10, 35)
        val at1040 = LocalDate.of(2026, 12, 14).atTime(10, 40)

        assertEquals(1, ScheduleEngine.currentPair(calls, at0900)?.pair)
        assertEquals(1, ScheduleEngine.currentPair(calls, at1034)?.pair)
        assertNull("At exact end time 10:35, lesson 1 has already concluded", ScheduleEngine.currentPair(calls, at1035))
        assertNull("In break at 10:40, no lesson is currently running", ScheduleEngine.currentPair(calls, at1040))
    }

    @Test
    fun pickVariant_prioritizesLaterEffectiveDate() {
        val variants = listOf(
            LessonItem(pair = 1, subject = "Базовый курс", start = "09:00", from = null),
            LessonItem(pair = 1, subject = "Продвинутый курс", start = "09:00", from = "2026-09-24"),
            LessonItem(pair = 1, subject = "Специальный курс", start = "09:00", from = "2026-11-01")
        )

        val beforeAll = ScheduleEngine.pickVariant(variants, "2026-09-20")
        assertNotNull(beforeAll)
        assertEquals("Базовый курс", beforeAll?.subject)

        val middle = ScheduleEngine.pickVariant(variants, "2026-10-15")
        assertNotNull(middle)
        assertEquals("Продвинутый курс", middle?.subject)

        val late = ScheduleEngine.pickVariant(variants, "2026-12-14")
        assertNotNull(late)
        assertEquals("Специальный курс", late?.subject)
    }

    @Test
    fun applyOverrides_replacesLessonAndHidesCancelled() {
        val baseLessons = listOf(
            LessonItem(pair = 1, subject = "Экономика", type = "Лекция", room = "1-10", start = "09:00", end = "10:35"),
            LessonItem(pair = 2, subject = "Статистика", type = "Практика", room = "2-15", start = "10:50", end = "12:25")
        )
        val overrides = listOf(
            PersonalOverride(
                id = "ov-1",
                group = "А-11",
                scope = "date",
                targetIso = "2026-12-14",
                action = "edit",
                targetKey = ScheduleEngine.lessonKey(baseLessons[0]),
                subject = "Мировая экономика",
                room = "3-20"
            ),
            PersonalOverride(
                id = "ov-2",
                group = "А-11",
                scope = "date",
                targetIso = "2026-12-14",
                action = "cancel",
                targetKey = ScheduleEngine.lessonKey(baseLessons[1])
            )
        )

        val merged = ScheduleEngine.applyOverrides(baseLessons, "2026-12-14", "под чертой", overrides, "А-11")
        assertEquals(1, merged.size)
        val edited = merged[0]
        assertEquals("Мировая экономика", edited.subject)
        assertEquals("3-20", edited.room)
        assertTrue(edited.edited)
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
            end = "10:35"
        )
        val overrides = listOf(
            PersonalOverride(
                id = "ov-clear",
                group = "А-11",
                scope = "date",
                targetIso = "2026-12-14",
                action = "edit",
                targetKey = ScheduleEngine.lessonKey(baseLesson),
                room = "", // explicit clear
                teacher = null // preserve original
            )
        )

        val merged = ScheduleEngine.applyOverrides(listOf(baseLesson), "2026-12-14", "под чертой", overrides, "А-11")
        assertEquals(1, merged.size)
        assertNull("Explicit empty string clears room", merged[0].room)
        assertEquals("Null preserves original teacher", "Кузменкова И.А.", merged[0].teacher)
    }
}
