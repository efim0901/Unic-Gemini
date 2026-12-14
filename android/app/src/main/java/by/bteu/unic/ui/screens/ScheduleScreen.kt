package by.bteu.unic.ui.screens

import androidx.compose.animation.*
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.*
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.GlassSegmentedControl
import by.bteu.unic.ui.motion.SpatialHeroArt
import by.bteu.unic.ui.theme.LocalUnicColors
import java.time.DayOfWeek
import java.time.LocalDate
import kotlin.math.abs

@Composable
fun ScheduleScreen(
    state: UnicUiState,
    onOpenPicker: () -> Unit,
    onSetViewMode: (ScheduleViewMode) -> Unit,
    onShiftDay: (Long) -> Unit,
    onJumpToday: () -> Unit,
    onJumpTomorrow: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenDayFromWeek: (String) -> Unit,
    onTeacherClick: (String, String) -> Unit,
    onEditLesson: (LessonItem) -> Unit,
    onAddCustomLesson: () -> Unit,
    onToggleHoliday: (String, Boolean) -> Unit,
    onSnowflakeTap: () -> Unit,
    onBrandTap: () -> Unit,
) {
    val c = LocalUnicColors.current
    val scroll = rememberScrollState()
    val groupName = state.prefs.groupName
    val faculty = state.data.faculties.firstOrNull { groupName in it.groups }
    val holiday = if (state.prefs.holidayMode == HolidayMode.AUTO) ScheduleEngine.holidayState(state.now) else null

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

        // Top Bar: Brand + Group Pill + Day/Week Switch
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            UnicBrandPill(onClick = onBrandTap)

            Surface(
                onClick = onOpenPicker,
                shape = RoundedCornerShape(999.dp),
                color = c.surfaceGlass,
                border = BorderStroke(1.dp, c.borderStrong),
                modifier = Modifier.weight(1f),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                ) {
                    if (faculty != null) {
                        Text(
                            text = faculty.displayShort,
                            color = c.accentStrong,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            maxLines = 1,
                        )
                        Spacer(Modifier.width(5.dp))
                    }
                    Text(
                        text = groupName ?: "Выбрать",
                        color = c.text,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(Modifier.width(2.dp))
                    Icon(
                        imageVector = Icons.Rounded.KeyboardArrowDown,
                        contentDescription = "Сменить группу",
                        tint = c.muted,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }

            GlassSegmentedControl(
                options = ScheduleViewMode.entries.map { it.label },
                selectedIndex = ScheduleViewMode.entries.indexOf(state.viewMode),
                onSelect = { idx -> onSetViewMode(ScheduleViewMode.entries[idx]) },
                modifier = Modifier.width(138.dp),
            )
        }

        Spacer(Modifier.height(14.dp))

        AnimatedContent(
            targetState = state.viewMode,
            transitionSpec = {
                val forward = targetState == ScheduleViewMode.WEEK
                (slideInHorizontally(spring(dampingRatio = 0.82f, stiffness = 380f)) { if (forward) it / 4 else -it / 4 } + fadeIn())
                    .togetherWith(slideOutHorizontally { if (forward) -it / 4 else it / 4 } + fadeOut())
            },
            label = "viewModeContent",
        ) { mode ->
            when (mode) {
                ScheduleViewMode.DAY -> DayScheduleBody(
                    state = state,
                    onShiftDay = onShiftDay,
                    onJumpToday = onJumpToday,
                    onJumpTomorrow = onJumpTomorrow,
                    onOpenCalendar = onOpenCalendar,
                    onTeacherClick = onTeacherClick,
                    onEditLesson = onEditLesson,
                    onAddCustomLesson = onAddCustomLesson,
                )
                ScheduleViewMode.WEEK -> WeekScheduleBody(
                    state = state,
                    onShiftWeek = onShiftDay,
                    onOpenDayFromWeek = onOpenDayFromWeek,
                )
            }
        }
    }
}

@Composable
private fun DayScheduleBody(
    state: UnicUiState,
    onShiftDay: (Long) -> Unit,
    onJumpToday: () -> Unit,
    onJumpTomorrow: () -> Unit,
    onOpenCalendar: () -> Unit,
    onTeacherClick: (String, String) -> Unit,
    onEditLesson: (LessonItem) -> Unit,
    onAddCustomLesson: () -> Unit,
) {
    val c = LocalUnicColors.current
    val groupName = state.prefs.groupName
    val langCode = state.prefs.langCode
    val selectedDate = ScheduleEngine.fromIso(state.selectedDate)
    val todayIso = ScheduleEngine.toIso(state.today)
    val tomorrowIso = ScheduleEngine.toIso(state.today.plusDays(1))
    val isToday = state.selectedDate == todayIso
    val nowMinutes = state.now.hour * 60 + state.now.minute

    val dayResult = remember(state.data, groupName, state.selectedDate, langCode, state.prefs.overrides) {
        val base = ScheduleEngine.scheduleFor(state.data, groupName, state.selectedDate, langCode)
        val merged = ScheduleEngine.applyOverrides(base.lessons, state.selectedDate, base.weekType, state.prefs.overrides, groupName)
        base.copy(lessons = merged)
    }

    var dragAccum by remember { mutableFloatStateOf(0f) }

    Column(modifier = Modifier.fillMaxWidth()) {
        // Layered Date Hero Card (SpatialHeroArt floats cleanly above glass surface on top-right)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .pointerInput(state.selectedDate) {
                    detectHorizontalDragGestures(
                        onDragStart = { dragAccum = 0f },
                        onHorizontalDrag = { _, dragAmount -> dragAccum += dragAmount },
                        onDragEnd = {
                            if (abs(dragAccum) > 72f) {
                                onShiftDay(if (dragAccum < 0) 1L else -1L)
                            }
                            dragAccum = 0f
                        },
                    )
                },
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 18.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .background(
                        Brush.linearGradient(
                            listOf(
                                c.accent.copy(alpha = if (c.isLight) 0.14f else 0.25f),
                                c.surfaceGlass,
                            )
                        )
                    )
                    .border(1.dp, c.borderStrong, RoundedCornerShape(28.dp))
                    .clickable(onClick = onOpenCalendar)
                    .padding(horizontal = 20.dp, vertical = 18.dp),
            ) {
                AnimatedContent(
                    targetState = state.selectedDate,
                    transitionSpec = {
                        val forward = targetState > initialState
                        (slideInHorizontally(spring(dampingRatio = 0.8f, stiffness = 420f)) { if (forward) it / 4 else -it / 4 } + fadeIn())
                            .togetherWith(slideOutHorizontally { if (forward) -it / 4 else it / 4 } + fadeOut())
                    },
                    label = "dateHeroFlip",
                ) { iso ->
                    val d = ScheduleEngine.fromIso(iso)
                    val rel = ScheduleEngine.relativeDayLabel(iso, state.today)
                    val weekdayName = ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(d)] ?: ""

                    Column(modifier = Modifier.fillMaxWidth(0.70f)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (dayResult.weekType != null) {
                                TonePill(
                                    text = dayResult.weekType.uppercase(),
                                    toneColor = if (dayResult.weekType == "над чертой") c.accentStrong else c.gold,
                                    softColor = if (dayResult.weekType == "над чертой") c.accentSoft else c.goldSoft,
                                )
                            }
                            if (iso == todayIso || iso == tomorrowIso) {
                                TonePill(
                                    text = rel.uppercase(),
                                    toneColor = if (iso == todayIso) c.live else c.teal,
                                    softColor = if (iso == todayIso) c.liveSoft else c.tealSoft,
                                )
                            }
                        }

                        Spacer(Modifier.height(10.dp))

                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(
                                text = d.dayOfMonth.toString(),
                                color = c.text,
                                fontSize = 36.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = (-1).sp,
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.padding(bottom = 3.dp)) {
                                Text(
                                    text = ScheduleEngine.formatDateLong(d).substringAfter(' '),
                                    color = c.text,
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = weekdayName,
                                    color = c.muted,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                        }

                        Spacer(Modifier.height(8.dp))

                        val summary = buildString {
                            if (dayResult.lessons.isEmpty() && dayResult.exams.isEmpty()) {
                                append("Свободный день")
                            } else {
                                if (dayResult.lessons.isNotEmpty()) {
                                    append(ScheduleEngine.pairsLabel(dayResult.lessons.size))
                                    val firstStart = dayResult.lessons.firstOrNull()?.start
                                    val lastEnd = dayResult.lessons.lastOrNull()?.end
                                    if (!firstStart.isNullOrBlank() && !lastEnd.isNullOrBlank()) {
                                        append(" · $firstStart – $lastEnd")
                                    }
                                }
                                if (dayResult.exams.isNotEmpty()) {
                                    if (isNotEmpty()) append(" · ")
                                    append(ScheduleEngine.eventsLabel(dayResult.exams.size))
                                }
                            }
                        }
                        Text(summary, color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                    }
                }
            }

            // Interactive 3D orbital art floating cleanly over upper-right corner
            SpatialHeroArt(
                resId = R.drawable.art_orbit,
                floatAmplitude = 7.dp,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 10.dp)
                    .size(116.dp),
            )
        }

        Spacer(Modifier.height(12.dp))

        // Quick Day Navigation Strip
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            FilledTonalIconButton(
                onClick = { onShiftDay(-1) },
                colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = c.surfaceGlass),
                modifier = Modifier.size(38.dp),
            ) {
                Icon(Icons.Rounded.ChevronLeft, contentDescription = "Предыдущий день", tint = c.text)
            }

            DayNavChip(
                text = "Сегодня",
                active = state.selectedDate == todayIso,
                onClick = onJumpToday,
                modifier = Modifier.weight(1f),
            )
            DayNavChip(
                text = "Завтра",
                active = state.selectedDate == tomorrowIso,
                onClick = onJumpTomorrow,
                modifier = Modifier.weight(1f),
            )
            Surface(
                onClick = onOpenCalendar,
                shape = RoundedCornerShape(14.dp),
                color = c.surfaceGlass,
                border = BorderStroke(1.dp, c.border),
                modifier = Modifier.height(38.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(horizontal = 12.dp),
                ) {
                    Icon(Icons.Rounded.CalendarMonth, contentDescription = "Календарь", tint = c.accentStrong, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("Дата", color = c.text, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            FilledTonalIconButton(
                onClick = { onShiftDay(1) },
                colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = c.surfaceGlass),
                modifier = Modifier.size(38.dp),
            ) {
                Icon(Icons.Rounded.ChevronRight, contentDescription = "Следующий день", tint = c.text)
            }
        }

        // Live Day Spotlight Card when today has scheduled calls or lessons
        if (isToday && (dayResult.lessons.isNotEmpty() || state.data.calls.isNotEmpty())) {
            val segments = remember(state.data.calls) { ScheduleEngine.dayTimeline(state.data.calls) }
            val tNow = remember(segments, state.now) { ScheduleEngine.timelineNow(segments, state.now) }
            val liveStatus = remember(tNow) { ScheduleEngine.timelineStatus(tNow) }
            val currentLesson = dayResult.lessons.firstOrNull { l ->
                !l.exam && !l.end.isNullOrBlank() &&
                    nowMinutes >= ScheduleEngine.minutesOf(l.start) &&
                    nowMinutes < ScheduleEngine.minutesOf(l.end)
            }
            val nextLesson = dayResult.lessons.firstOrNull { l ->
                !l.exam && ScheduleEngine.minutesOf(l.start) > nowMinutes
            }

            if (liveStatus != null || nextLesson != null) {
                Spacer(Modifier.height(12.dp))
                GlassCard(
                    cornerRadius = 20.dp,
                    highlightBorder = currentLesson != null,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = liveStatus ?: if (nextLesson != null) "Ближайшая пара в ${nextLesson.start}" else "На сегодня всё",
                                color = if (currentLesson != null) c.live else c.accentStrong,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = "%02d:%02d".format(state.now.hour, state.now.minute),
                                color = c.muted,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        if (currentLesson != null) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "${currentLesson.subject}${currentLesson.room?.let { " · ауд. $it" } ?: ""}",
                                color = c.text,
                                fontSize = 13.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        } else if (nextLesson != null) {
                            Spacer(Modifier.height(4.dp))
                            val left = ScheduleEngine.minutesOf(nextLesson.start) - nowMinutes
                            Text(
                                text = "Далее: ${nextLesson.subject} · через ${ScheduleEngine.formatMinutes(left)}",
                                color = c.text,
                                fontSize = 13.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        // Session / Exam Events on Selected Day
        if (dayResult.exams.isNotEmpty()) {
            Spacer(Modifier.height(14.dp))
            dayResult.exams.forEach { exam ->
                GlassCard(
                    cornerRadius = 20.dp,
                    highlightBorder = true,
                    modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            TonePill(
                                text = (exam.type ?: "Сессия").uppercase(),
                                toneColor = c.exam,
                                softColor = c.examSoft,
                            )
                            if (exam.start.isNotBlank()) {
                                Text(exam.start, color = c.gold, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(exam.subject, color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        val parts = remember(exam.teacher) { ScheduleEngine.teacherParts(exam.teacher) }
                        if (!exam.room.isNullOrBlank() || parts.isNotEmpty()) {
                            Spacer(Modifier.height(6.dp))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                            ) {
                                if (!exam.room.isNullOrBlank()) {
                                    Text("Ауд. ${exam.room}", color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                }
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

        Spacer(Modifier.height(14.dp))

        // Lessons Body or Empty Day
        val slots = remember(dayResult.lessons) { ScheduleEngine.groupSlots(dayResult.lessons) }
        if (slots.isEmpty()) {
            SpatialEmptyCard(
                kind = SpatialKind.CHILL,
                title = if (dayResult.isWeekend) "Воскресенье — выходной" else "Пар в этот день нет",
                subtitle = if (dayResult.isWeekend) {
                    "Отдохните перед новой неделей или переключитесь на понедельник."
                } else {
                    "По стабильному расписанию занятия на выбранную дату отсутствуют."
                },
                primaryActionText = "Следующий день",
                onPrimaryAction = { onShiftDay(1) },
                secondaryActionText = "+ Своя пара",
                onSecondaryAction = onAddCustomLesson,
            )
        } else {
            if (state.prefs.designMode == DesignMode.CLASSIC) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    dayResult.lessons.forEach { item ->
                        ClassicLessonCard(
                            item = item,
                            onTeacherClick = onTeacherClick,
                            onEditClick = onEditLesson,
                        )
                    }
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    slots.forEachIndexed { idx, slot ->
                        LessonSlotRow(
                            slot = slot,
                            isToday = isToday,
                            nowMinutes = nowMinutes,
                            onTeacherClick = onTeacherClick,
                            onEditClick = onEditLesson,
                        )
                        val nextSlot = slots.getOrNull(idx + 1)
                        if (nextSlot != null && slot.end.isNotBlank() && nextSlot.start.isNotBlank()) {
                            val gap = ScheduleEngine.minutesOf(nextSlot.start) - ScheduleEngine.minutesOf(slot.end)
                            if (gap > 0) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(start = 64.dp),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(c.borderStrong),
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        text = "Перерыв ${ScheduleEngine.formatMinutes(gap)} · ${slot.end} – ${nextSlot.start}",
                                        color = c.muted,
                                        fontSize = 11.sp,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Spacer(Modifier.height(14.dp))
            OutlinedButton(
                onClick = onAddCustomLesson,
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, c.borderStrong),
                modifier = Modifier.fillMaxWidth().height(46.dp),
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, tint = c.accentStrong, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Добавить свою пару", color = c.text, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun DayNavChip(
    text: String,
    active: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = if (active) c.accentSoft else c.surfaceGlass,
        border = BorderStroke(1.dp, if (active) c.accentBorder else c.border),
        modifier = modifier.height(38.dp),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = text,
                color = if (active) c.accentStrong else c.text,
                fontSize = 12.sp,
                fontWeight = if (active) FontWeight.Bold else FontWeight.SemiBold,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun ClassicLessonCard(
    item: LessonItem,
    onTeacherClick: (String, String) -> Unit,
    onEditClick: (LessonItem) -> Unit,
) {
    val c = LocalUnicColors.current
    val toneColor = toneColorFor(if (item.exam) LessonTone.EXAM else ScheduleEngine.typeTone(item.type))
    GlassCard(cornerRadius = 18.dp, highlightBorder = item.edited, modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TonePill(
                        text = if (item.pair != null) "${item.pair} пара" else (item.type ?: "Пара"),
                        toneColor = toneColor,
                        softColor = toneColor.copy(alpha = 0.14f),
                    )
                    Text(
                        text = listOfNotNull(item.start.ifBlank { null }, item.end?.ifBlank { null }).joinToString(" – "),
                        color = c.muted,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                if (!item.exam && item.ovKey != null) {
                    IconButton(onClick = { onEditClick(item) }, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Rounded.Edit, contentDescription = "Изменить пару", tint = c.muted, modifier = Modifier.size(16.dp))
                    }
                }
            }
            Spacer(Modifier.height(6.dp))
            Text(item.subject.ifBlank { "Пара" }, color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            val parts = remember(item.teacher) { ScheduleEngine.teacherParts(item.teacher) }
            if (!item.room.isNullOrBlank() || parts.isNotEmpty() || !item.type.isNullOrBlank()) {
                Spacer(Modifier.height(6.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                ) {
                    if (!item.type.isNullOrBlank()) Text(item.type, color = toneColor, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    if (!item.room.isNullOrBlank()) Text("Ауд. ${item.room}", color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.Bold)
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

@Composable
private fun WeekScheduleBody(
    state: UnicUiState,
    onShiftWeek: (Long) -> Unit,
    onOpenDayFromWeek: (String) -> Unit,
) {
    val c = LocalUnicColors.current
    val anchor = ScheduleEngine.fromIso(state.selectedDate)
    val monday = anchor.with(DayOfWeek.MONDAY)
    val saturday = monday.plusDays(5)
    val groupName = state.prefs.groupName
    val langCode = state.prefs.langCode
    val todayIso = ScheduleEngine.toIso(state.today)

    val days = remember(state.data, groupName, monday, langCode, state.prefs.overrides) {
        (0..6).map { offset ->
            val d = monday.plusDays(offset.toLong())
            val iso = ScheduleEngine.toIso(d)
            val base = ScheduleEngine.scheduleFor(state.data, groupName, iso, langCode)
            val merged = ScheduleEngine.applyOverrides(base.lessons, iso, base.weekType, state.prefs.overrides, groupName)
            Triple(d, iso, base.copy(lessons = merged))
        }.filterIndexed { idx, (_, _, res) ->
            idx < 6 || res.lessons.isNotEmpty() || res.exams.isNotEmpty()
        }
    }

    val totalPairs = days.sumOf { it.third.lessons.size }
    val totalSession = days.sumOf { it.third.exams.size }
    val weekType = days.firstOrNull()?.third?.weekType

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        ScreenHeroStage(
            kicker = weekType?.uppercase() ?: "НЕДЕЛЯ",
            kickerGold = weekType == "под чертой",
            title = "${ScheduleEngine.formatDateLong(monday)} — ${ScheduleEngine.formatDateLong(saturday)}",
            subtitle = buildString {
                append(ScheduleEngine.pairsLabel(totalPairs))
                if (totalSession > 0) append(" · ${ScheduleEngine.eventsLabel(totalSession)} сессии")
            },
            artRes = R.drawable.art_flow,
        )

        // Week switcher & Legend
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth(),
        ) {
            OutlinedButton(
                onClick = { onShiftWeek(-1) },
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, c.borderStrong),
                modifier = Modifier.height(38.dp),
            ) {
                Icon(Icons.Rounded.ChevronLeft, contentDescription = null, tint = c.text, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(4.dp))
                Text("Пред. неделя", color = c.text, fontSize = 12.sp)
            }
            OutlinedButton(
                onClick = { onShiftWeek(1) },
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, c.borderStrong),
                modifier = Modifier.height(38.dp),
            ) {
                Text("След. неделя", color = c.text, fontSize = 12.sp)
                Spacer(Modifier.width(4.dp))
                Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = c.text, modifier = Modifier.size(18.dp))
            }
        }

        // Day cards
        days.forEach { (date, iso, res) ->
            val isToday = iso == todayIso
            val dayName = ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(date)] ?: ""
            val span = if (res.lessons.isNotEmpty()) {
                val first = res.lessons.first().start
                val last = res.lessons.last().end ?: res.lessons.last().start
                "$first – $last"
            } else ""

            GlassCard(
                cornerRadius = 22.dp,
                highlightBorder = isToday,
                onClick = { onOpenDayFromWeek(iso) },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                text = dayName,
                                color = if (isToday) c.accentStrong else c.text,
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = ScheduleEngine.formatDateLong(date),
                                color = c.muted,
                                fontSize = 13.sp,
                            )
                            if (isToday) {
                                TonePill("СЕГОДНЯ", c.live, c.liveSoft)
                            }
                        }
                        if (span.isNotBlank()) {
                            Text(span, color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    if (res.lessons.isEmpty() && res.exams.isEmpty()) {
                        Spacer(Modifier.height(6.dp))
                        Text("Свободный день", color = c.muted, fontSize = 13.sp)
                    } else {
                        Spacer(Modifier.height(10.dp))
                        // Mini color bar for pairs of the day
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.fillMaxWidth()) {
                            res.lessons.forEach { l ->
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(4.dp)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(toneColorFor(ScheduleEngine.typeTone(l.type))),
                                )
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        res.lessons.forEach { l ->
                            val toneColor = toneColorFor(ScheduleEngine.typeTone(l.type))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                            ) {
                                Text(
                                    text = l.start,
                                    color = c.muted,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.width(44.dp),
                                )
                                Box(
                                    modifier = Modifier
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(toneColor),
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = l.subject,
                                    color = c.text,
                                    fontSize = 13.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f),
                                )
                                if (!l.room.isNullOrBlank()) {
                                    Spacer(Modifier.width(8.dp))
                                    Text(l.room, color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                        res.exams.forEach { ex ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                            ) {
                                Text(
                                    text = ex.start.ifBlank { "—" },
                                    color = c.exam,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.width(44.dp),
                                )
                                TonePill(ex.type ?: "Сессия", c.exam, c.examSoft)
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = ex.subject,
                                    color = c.text,
                                    fontSize = 13.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
