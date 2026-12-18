package by.bteu.unic.widget

import by.bteu.unic.model.GroupData
import by.bteu.unic.model.RawLesson
import by.bteu.unic.model.ScheduleData
import by.bteu.unic.model.ScheduleMeta
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime

class ScheduleWidgetStateTest {

    private fun sampleSchedule(thirdStart: String = "13:00"): ScheduleData = ScheduleData(
        meta = ScheduleMeta(semesterStart = "2026-09-14"),
        weekCalendar = mapOf(
            "над чертой" to listOf(listOf("2026-12-14", "2026-12-20")),
        ),
        groups = mapOf(
            "Р-11" to GroupData(
                weeks = mapOf(
                    "над чертой" to mapOf(
                        "1" to listOf(
                            RawLesson(
                                pair = 1,
                                start = "09:00",
                                end = "10:35",
                                subject = "Маркетинг",
                                type = "Лекция",
                                room = "1-14",
                            ),
                            RawLesson(
                                pair = 2,
                                start = "10:50",
                                end = "12:25",
                                subject = "Экономика",
                                type = "Практика",
                                room = "2-10",
                            ),
                            RawLesson(
                                pair = 3,
                                start = thirdStart,
                                end = "15:25",
                                subject = "Менеджмент",
                                type = "Семинар",
                                room = "3-12",
                            ),
                        ),
                    ),
                ),
            ),
        ),
    )

    @Test
    fun activeLesson_showsRemainingTimeAndNextLesson() {
        val state = ScheduleWidgetState.calculate(
            data = sampleSchedule(),
            groupName = "Р-11",
            language = null,
            overrides = emptyList(),
            now = LocalDateTime.of(2026, 12, 14, 9, 30),
        )

        assertEquals("ИДЁТ СЕЙЧАС", state.statusLabel)
        assertEquals("Маркетинг", state.mainTitle)
        assertEquals("До конца пары", state.countdownLabel)
        assertEquals(LocalDateTime.of(2026, 12, 14, 10, 35), state.countdownTarget)
        assertEquals("Экономика", state.nextTitle)
        assertTrue(state.progressPercent in 0..100)
    }

    @Test
    fun betweenPairs_showsBreakAndCountdownToNextStart() {
        val state = ScheduleWidgetState.calculate(
            data = sampleSchedule(),
            groupName = "Р-11",
            language = null,
            overrides = emptyList(),
            now = LocalDateTime.of(2026, 12, 14, 10, 40),
        )

        assertEquals("ПЕРЕМЕНА", state.statusLabel)
        assertEquals("Экономика", state.mainTitle)
        assertEquals("До начала", state.countdownLabel)
        assertEquals(LocalDateTime.of(2026, 12, 14, 10, 50), state.countdownTarget)
        assertEquals("Менеджмент", state.nextTitle)
    }

    @Test
    fun longGap_isIdentifiedAsWindow() {
        val state = ScheduleWidgetState.calculate(
            data = sampleSchedule(thirdStart = "13:50"),
            groupName = "Р-11",
            language = null,
            overrides = emptyList(),
            now = LocalDateTime.of(2026, 12, 14, 12, 40),
        )

        assertEquals("БОЛЬШОЕ ОКНО", state.statusLabel)
        assertEquals("Менеджмент", state.mainTitle)
        assertEquals(LocalDateTime.of(2026, 12, 14, 13, 50), state.countdownTarget)
    }

    @Test
    fun beforeFirstPair_showsFirstLessonAndCountdown() {
        val state = ScheduleWidgetState.calculate(
            data = sampleSchedule(),
            groupName = "Р-11",
            language = null,
            overrides = emptyList(),
            now = LocalDateTime.of(2026, 12, 14, 8, 45),
        )

        assertEquals("СЛЕДУЮЩАЯ ПАРА", state.statusLabel)
        assertEquals("Маркетинг", state.mainTitle)
        assertEquals(LocalDateTime.of(2026, 12, 14, 9, 0), state.countdownTarget)
    }

    @Test
    fun missingGroup_explainsHowToConfigureWidget() {
        val state = ScheduleWidgetState.calculate(
            data = sampleSchedule(),
            groupName = null,
            language = null,
            overrides = emptyList(),
            now = LocalDateTime.of(2026, 12, 14, 8, 0),
        )

        assertEquals("НАСТРОЙКА", state.statusLabel)
        assertTrue(state.mainTitle.contains("Выберите"))
        assertNull(state.countdownTarget)
        assertNotNull(state.mainDetails)
    }
}
