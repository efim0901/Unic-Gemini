package by.bteu.unic.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import by.bteu.unic.model.DesignMode
import by.bteu.unic.model.ExamItem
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
import by.bteu.unic.ui.motion.GlassTier
import by.bteu.unic.ui.motion.liquidGlassSurface
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import by.bteu.unic.ui.ClockState
import by.bteu.unic.ui.theme.LocalUnicColors
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

@Composable
fun SessionScreen(
    state: UnicUiState,
    clockFlow: StateFlow<ClockState>,
    onSetFilter: (SessionFilter) -> Unit,
    onTeacherClick: (String, String) -> Unit,
    onToggleHoliday: (String, Boolean) -> Unit,
    onSnowflakeTap: () -> Unit,
) {
    val c = LocalUnicColors.current
    val today by remember(clockFlow) { clockFlow.map { it.today }.distinctUntilChanged() }
        .collectAsStateWithLifecycle(initialValue = ScheduleEngine.minskNow().toLocalDate())
    val todayIso = remember(today) { ScheduleEngine.toIso(today) }
    val groupName = state.prefs.groupName
    val groupData = groupName?.let { state.data.groups[it] }
    val holiday = if (state.prefs.holidayMode == HolidayMode.AUTO) ScheduleEngine.holidayState(today.atStartOfDay()) else null
    val isClassic = state.prefs.designMode == DesignMode.CLASSIC
    val allEvents = groupData?.exams.orEmpty()
    val filtered = remember(allEvents, state.sessionFilter) {
        ScheduleEngine.filterSessionEvents(allEvents, state.sessionFilter)
    }
    val nextUpcomingIndex = remember(filtered, todayIso) {
        filtered.indexOfFirst { it.date >= todayIso }
    }

    LazyColumn(
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 124.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
    ) {
        if (holiday != null) {
            item(key = "session_holiday") {
                HolidayBannerCard(
                    greeting = holiday,
                    collapsed = state.prefs.holidayCollapsedDay == holiday.key,
                    onToggleCollapse = { onToggleHoliday(holiday.key, state.prefs.holidayCollapsedDay != holiday.key) },
                    onSnowflakeTap = onSnowflakeTap,
                )
            }
        }

        item(key = "session_hero") {
            ScreenHeroStage(
                kicker = "БЛИЖАЙШАЯ СЕССИЯ",
                kickerGold = true,
                title = "Сессия и зачёты",
                subtitle = "${groupName ?: "Группа не выбрана"} · ${ScheduleEngine.eventsLabel(filtered.size)}",
                artRes = R.drawable.art_crystal,
            )
        }

        item(key = "session_filter") {
            GlassSegmentedControl(
                options = SessionFilter.entries.map { it.label },
                selectedIndex = SessionFilter.entries.indexOf(state.sessionFilter),
                onSelect = { idx -> onSetFilter(SessionFilter.entries[idx]) },
                modifier = Modifier.fillMaxWidth(),
            )
        }

        if (filtered.isEmpty()) {
            item(key = "session_empty") {
                SpatialEmptyCard(
                    kind = SpatialKind.EXAMS,
                    title = "Событий пока нет",
                    subtitle = when (state.sessionFilter) {
                        SessionFilter.ALL -> "Даты зачётов и экзаменов для этой группы пока не добавлены."
                        SessionFilter.CREDITS -> "Зачётов и защит для этой группы не найдено."
                        SessionFilter.EXAMS -> "Экзаменов для этой группы не найдено."
                    },
                )
            }
        } else {
            itemsIndexed(
                filtered,
                key = { idx, item -> "ex_${item.date}_${item.subject}_$idx" },
            ) { idx, item ->
                val prevMonth = filtered.getOrNull(idx - 1)?.let {
                    val pd = ScheduleEngine.fromIso(it.date)
                    ScheduleEngine.formatMonthTitle(pd.year, pd.monthValue)
                }
                val d = ScheduleEngine.fromIso(item.date)
                val currentMonth = ScheduleEngine.formatMonthTitle(d.year, d.monthValue)
                val showMonthHeader = currentMonth != prevMonth

                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (showMonthHeader) {
                        Box(
                            modifier = Modifier
                                .padding(top = 4.dp)
                                .liquidGlassSurface(shape = RoundedCornerShape(999.dp), tier = GlassTier.THIN)
                                .padding(horizontal = 14.dp, vertical = 6.dp),
                        ) {
                            Text(
                                text = currentMonth.uppercase(),
                                color = c.muted,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = 0.8.sp,
                            )
                        }
                    }
                    if (isClassic) {
                        ClassicExamCard(item = item, todayIso = todayIso, onTeacherClick = onTeacherClick)
                    } else {
                        V2ExamRowCard(
                            item = item,
                            todayIso = todayIso,
                            isNext = idx == nextUpcomingIndex,
                            onTeacherClick = onTeacherClick,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun V2ExamRowCard(
    item: ExamItem,
    todayIso: String,
    isNext: Boolean,
    onTeacherClick: (String, String) -> Unit,
) {
    val c = LocalUnicColors.current
    val d = ScheduleEngine.fromIso(item.date)
    val diff = ScheduleEngine.daysBetween(todayIso, item.date)
    val isPast = diff < 0
    val typeText = item.type ?: "Зачёт"
    val isExam = "экзамен" in typeText.lowercase()
    val until = ScheduleEngine.untilLabel(item.date, todayIso)

    GlassCard(
        cornerRadius = 24.dp,
        tier = GlassTier.FROSTED,
        tintColor = if (isNext) c.accent else null,
        goldBorder = isNext,
        highlightBorder = !isNext && isExam,
        modifier = Modifier
            .fillMaxWidth()
            .alpha(if (isPast) 0.54f else 1f),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth().padding(16.dp),
        ) {
            // Left vertical date badge column (.x2-date)
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .width(58.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (isNext) c.goldSoft else c.accentStrong.copy(alpha = if (c.isLight) 0.08f else 0.12f))
                    .padding(vertical = 10.dp),
            ) {
                Text(
                    text = d.dayOfMonth.toString(),
                    color = if (isNext) c.gold else c.text,
                    fontSize = 23.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.5).sp,
                )
                Text(
                    text = ScheduleEngine.formatMonthShort(d),
                    color = c.muted,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = ScheduleEngine.DAY_SHORT[ScheduleEngine.isoWeekday(d)] ?: "",
                    color = if (isNext) c.gold else c.accentStrong,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                )
            }

            Spacer(Modifier.width(14.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    TonePill(
                        text = typeText.uppercase(),
                        toneColor = if (isExam) c.exam else c.accentStrong,
                        softColor = if (isExam) c.examSoft else c.accentSoft,
                    )
                    if (isNext) {
                        TonePill(until, c.gold, c.goldSoft)
                    } else {
                        Text(until, color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }

                Spacer(Modifier.height(8.dp))
                Text(
                    text = item.subject,
                    color = c.text,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    lineHeight = 20.sp,
                )

                Spacer(Modifier.height(6.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                ) {
                    if (item.start.isNotBlank()) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                            Icon(Icons.Rounded.Schedule, contentDescription = null, tint = c.gold, modifier = Modifier.size(14.dp))
                            Text(item.start, color = c.gold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    if (!item.room.isNullOrBlank()) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            Icon(Icons.Rounded.LocationOn, contentDescription = null, tint = c.accentStrong, modifier = Modifier.size(14.dp))
                            Text("Ауд. ${item.room}", color = c.accentStrong, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                val parts = remember(item.teacher) { ScheduleEngine.teacherParts(item.teacher) }
                if (parts.isNotEmpty()) {
                    Spacer(Modifier.height(4.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                    ) {
                        parts.forEach { p ->
                            if (p.key != null) {
                                Text(
                                    text = p.text,
                                    color = c.accentStrong,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .clickable { onTeacherClick(p.key, p.text) }
                                        .padding(horizontal = 4.dp, vertical = 2.dp),
                                )
                            } else if (p.text.isNotBlank()) {
                                Text(p.text.trim(), color = c.muted, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ClassicExamCard(
    item: ExamItem,
    todayIso: String,
    onTeacherClick: (String, String) -> Unit,
) {
    val c = LocalUnicColors.current
    val d = ScheduleEngine.fromIso(item.date)
    val diff = ScheduleEngine.daysBetween(todayIso, item.date)
    val isPast = diff < 0
    val isToday = diff == 0
    val typeText = item.type ?: "Зачёт"
    val isExam = "экзамен" in typeText.lowercase()

    GlassCard(
        cornerRadius = 20.dp,
        tier = GlassTier.FROSTED,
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
                    if (isToday) TonePill("СЕГОДНЯ", c.gold, c.goldSoft)
                }
                Text(
                    text = ScheduleEngine.untilLabel(item.date, todayIso),
                    color = if (isToday) c.gold else c.muted,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            Spacer(Modifier.height(10.dp))
            Text(item.subject, color = c.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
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
                if (item.start.isNotBlank()) Text(item.start, color = c.gold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                if (!item.room.isNullOrBlank()) Text("Ауд. ${item.room}", color = c.accentStrong, fontSize = 13.sp, fontWeight = FontWeight.Bold)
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
