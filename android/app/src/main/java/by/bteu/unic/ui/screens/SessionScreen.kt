package by.bteu.unic.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.HolidayMode
import by.bteu.unic.model.SessionFilter
import by.bteu.unic.model.SpatialKind
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.HolidayBannerCard
import by.bteu.unic.ui.components.ScreenHeroStage
import by.bteu.unic.ui.components.SpatialEmptyCard
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.GlassSegmentedControl
import by.bteu.unic.ui.theme.LocalUnicColors

@Composable
fun SessionScreen(
    state: UnicUiState,
    onSetFilter: (SessionFilter) -> Unit,
    onTeacherClick: (String, String) -> Unit,
    onToggleHoliday: (String, Boolean) -> Unit,
    onSnowflakeTap: () -> Unit,
) {
    val c = LocalUnicColors.current
    val scroll = rememberScrollState()
    val groupName = state.prefs.groupName
    val groupData = groupName?.let { state.data.groups[it] }
    val holiday = if (state.prefs.holidayMode == HolidayMode.AUTO) ScheduleEngine.holidayState(state.now) else null

    val todayIso = ScheduleEngine.toIso(state.today)
    val allEvents = groupData?.exams.orEmpty()
    val filtered = remember(allEvents, state.sessionFilter) {
        ScheduleEngine.filterSessionEvents(allEvents, state.sessionFilter)
    }
    val byMonth = remember(filtered) {
        filtered.groupBy { item ->
            val d = ScheduleEngine.fromIso(item.date)
            ScheduleEngine.formatMonthTitle(d.year, d.monthValue)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scroll)
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .padding(bottom = 96.dp),
    ) {
        if (holiday != null) {
            HolidayBannerCard(
                greeting = holiday,
                collapsed = state.prefs.holidayCollapsedDay == holiday.key,
                onToggleCollapse = { onToggleHoliday(holiday.key, state.prefs.holidayCollapsedDay != holiday.key) },
                onSnowflakeTap = onSnowflakeTap,
            )
            Spacer(Modifier.height(12.dp))
        }

        ScreenHeroStage(
            kicker = "БЛИЖАЙШАЯ СЕССИЯ",
            kickerGold = true,
            title = "Сессия и зачёты",
            subtitle = "${groupName ?: "Группа не выбрана"} · ${ScheduleEngine.eventsLabel(filtered.size)}",
            artRes = R.drawable.art_crystal,
        )

        Spacer(Modifier.height(14.dp))

        GlassSegmentedControl(
            options = SessionFilter.entries.map { it.label },
            selectedIndex = SessionFilter.entries.indexOf(state.sessionFilter),
            onSelect = { idx -> onSetFilter(SessionFilter.entries[idx]) },
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(14.dp))

        AnimatedContent(
            targetState = state.sessionFilter,
            transitionSpec = {
                (slideInVertically { it / 16 } + fadeIn()).togetherWith(fadeOut())
            },
            label = "sessionFilterBody",
        ) { _ ->
            if (filtered.isEmpty()) {
                SpatialEmptyCard(
                    kind = SpatialKind.EXAMS,
                    title = "Событий пока нет",
                    subtitle = when (state.sessionFilter) {
                        SessionFilter.ALL -> "Даты зачётов и экзаменов для этой группы пока не добавлены."
                        SessionFilter.CREDITS -> "Зачётов и защит для этой группы не найдено."
                        SessionFilter.EXAMS -> "Экзаменов для этой группы не найдено."
                    },
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    byMonth.forEach { (monthTitle, items) ->
                        Text(
                            text = monthTitle,
                            color = c.muted,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(start = 4.dp, top = 4.dp),
                        )

                        items.forEach { item ->
                            val d = ScheduleEngine.fromIso(item.date)
                            val diff = ScheduleEngine.daysBetween(todayIso, item.date)
                            val isPast = diff < 0
                            val isToday = diff == 0
                            val typeText = item.type ?: "Зачёт"
                            val isExam = "экзамен" in typeText.lowercase()

                            GlassCard(
                                cornerRadius = 22.dp,
                                highlightBorder = isToday || isExam,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .alpha(if (isPast) 0.56f else 1f),
                            ) {
                                Column(modifier = Modifier.padding(16.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            TonePill(
                                                text = typeText.uppercase(),
                                                toneColor = if (isExam) c.exam else c.accentStrong,
                                                softColor = if (isExam) c.examSoft else c.accentSoft,
                                            )
                                            if (isToday) {
                                                TonePill("СЕГОДНЯ", c.gold, c.goldSoft)
                                            }
                                        }
                                        Text(
                                            text = ScheduleEngine.untilLabel(item.date, todayIso),
                                            color = if (isToday) c.gold else c.muted,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                    }

                                    Spacer(Modifier.height(10.dp))

                                    Text(
                                        text = item.subject,
                                        color = c.text,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.Bold,
                                        lineHeight = 22.sp,
                                    )

                                    Spacer(Modifier.height(8.dp))

                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                                    ) {
                                        Text(
                                            text = "${ScheduleEngine.formatDateLong(d)} (${ScheduleEngine.DAY_SHORT[ScheduleEngine.isoWeekday(d)]})",
                                            color = c.text,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                        if (item.start.isNotBlank()) {
                                            Text(item.start, color = c.gold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                        }
                                        if (!item.room.isNullOrBlank()) {
                                            Text("Ауд. ${item.room}", color = c.accentStrong, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }

                                    val parts = remember(item.teacher) { ScheduleEngine.teacherParts(item.teacher) }
                                    if (parts.isNotEmpty()) {
                                        Spacer(Modifier.height(6.dp))
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                                        ) {
                                            parts.forEach { p ->
                                                if (p.key != null) {
                                                    Text(
                                                        text = p.text,
                                                        color = c.accentStrong,
                                                        fontSize = 13.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        modifier = Modifier
                                                            .clip(RoundedCornerShape(8.dp))
                                                            .clickable { onTeacherClick(p.key, p.text) }
                                                            .padding(horizontal = 4.dp, vertical = 2.dp),
                                                    )
                                                } else if (p.text.isNotBlank()) {
                                                    Text(p.text.trim(), color = c.muted, fontSize = 13.sp)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
