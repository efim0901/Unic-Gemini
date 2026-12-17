package by.bteu.unic.ui.screens

import androidx.compose.animation.*
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import by.bteu.unic.ui.ClockState
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.*
import by.bteu.unic.ui.motion.*
import by.bteu.unic.ui.theme.LocalUnicColors
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.time.DayOfWeek
import java.time.LocalDate
import kotlin.math.abs
import kotlin.math.max

@Composable
fun ScheduleScreen(
    state: UnicUiState,
    clockFlow: StateFlow<ClockState>,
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
    onHighlightSlot: (String) -> Unit,
    onToggleHoliday: (String, Boolean) -> Unit,
    onSnowflakeTap: () -> Unit,
    onBrandTap: () -> Unit,
) {
    val clock by clockFlow.collectAsStateWithLifecycle()
    val now = clock.now
    val today = clock.today
    val c = LocalUnicColors.current
    val groupName = state.prefs.groupName
    val faculty = remember(state.data.faculties, groupName) {
        state.data.faculties.firstOrNull { groupName in it.groups }
    }
    val holiday = if (state.prefs.holidayMode == HolidayMode.AUTO) ScheduleEngine.holidayState(now) else null
    val isClassic = state.prefs.designMode == DesignMode.CLASSIC

    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    val selectedDate = ScheduleEngine.fromIso(state.selectedDate)
    val todayIso = remember(today) { ScheduleEngine.toIso(today) }
    val tomorrowIso = remember(today) { ScheduleEngine.toIso(today.plusDays(1)) }
    val isToday = state.selectedDate == todayIso
    val nowMinutes = now.hour * 60 + now.minute

    val dayResult = remember(state.data, groupName, state.selectedDate, state.prefs.langCode, state.prefs.overrides) {
        val base = ScheduleEngine.scheduleFor(state.data, groupName, state.selectedDate, state.prefs.langCode)
        val merged = ScheduleEngine.applyOverrides(base.lessons, state.selectedDate, base.weekType, state.prefs.overrides, groupName)
        base.copy(lessons = merged)
    }
    val slots = remember(dayResult.lessons) { ScheduleEngine.groupSlots(dayResult.lessons) }
    val hasHolidayBanner = holiday != null
    val hasDayTimelineCard = isToday && (dayResult.lessons.isNotEmpty() || state.data.calls.isNotEmpty())
    val hasDaySteps = !isClassic && slots.size > 1
    val firstStartMin = remember(slots) {
        slots.firstOrNull()?.start?.takeIf { it.isNotBlank() }?.let { ScheduleEngine.minutesOf(it) }
    }
    val hasBeforeFirstHint = !isClassic && slots.isNotEmpty() && isToday && firstStartMin != null && nowMinutes < firstStartMin
    val hasRailHead = !isClassic && slots.isNotEmpty()
    val slotStartOffset = (if (hasHolidayBanner) 1 else 0) +
        3 +
        (if (hasDayTimelineCard) 1 else 0) +
        (if (hasDaySteps) 1 else 0) +
        dayResult.exams.size +
        (if (hasRailHead) 1 else 0) +
        (if (hasBeforeFirstHint) 1 else 0)

    // Week precomputed days
    val monday = remember(selectedDate) { selectedDate.with(DayOfWeek.MONDAY) }
    val saturday = remember(monday) { monday.plusDays(5) }
    val weekDays = remember(state.data, groupName, monday, state.prefs.langCode, state.prefs.overrides) {
        (0..6).map { offset ->
            val d = monday.plusDays(offset.toLong())
            val iso = ScheduleEngine.toIso(d)
            val base = ScheduleEngine.scheduleFor(state.data, groupName, iso, state.prefs.langCode)
            val merged = ScheduleEngine.applyOverrides(base.lessons, iso, base.weekType, state.prefs.overrides, groupName)
            Triple(d, iso, base.copy(lessons = merged))
        }.filterIndexed { idx, (_, _, res) ->
            idx < 6 || res.lessons.isNotEmpty() || res.exams.isNotEmpty()
        }
    }

    LazyColumn(
        state = listState,
        contentPadding = PaddingValues(
            start = 18.dp,
            end = 18.dp,
            top = 12.dp,
            bottom = 124.dp,
        ),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
    ) {
        if (holiday != null) {
            item(key = "holiday_banner") {
                HolidayBannerCard(
                    greeting = holiday,
                    collapsed = state.prefs.holidayCollapsedDay == holiday.key,
                    onToggleCollapse = { onToggleHoliday(holiday.key, state.prefs.holidayCollapsedDay != holiday.key) },
                    onSnowflakeTap = onSnowflakeTap,
                )
            }
        }

        // Top Bar: Brand mark (V2) / Brand pill (Classic) + Group Pill + Day/Week Switch
        item(key = "topbar") {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 2.dp),
            ) {
                if (isClassic) {
                    UnicBrandPill(onClick = onBrandTap)
                } else {
                    UnicTopbarMark(onClick = onBrandTap)
                }

                val pillShape = RoundedCornerShape(999.dp)
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .weight(1f)
                        .height(44.dp)
                        .bounceClick(pressedScale = 0.96f, onClick = onOpenPicker)
                        .liquidGlassSurface(shape = pillShape, tier = GlassTier.THIN),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                        modifier = Modifier.padding(horizontal = 12.dp),
                    ) {
                        if (faculty != null) {
                            Text(
                                text = faculty.displayShort,
                                color = c.accentStrong,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.ExtraBold,
                                maxLines = 1,
                            )
                            Text(" / ", color = c.muted, fontSize = 12.sp)
                        }
                        Text(
                            text = groupName ?: "Выбрать",
                            color = c.text,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Spacer(Modifier.width(4.dp))
                        Icon(
                            imageVector = Icons.Rounded.KeyboardArrowDown,
                            contentDescription = "Сменить группу",
                            tint = c.accentStrong,
                            modifier = Modifier.size(17.dp),
                        )
                    }
                }

                GlassSegmentedControl(
                    options = ScheduleViewMode.entries.map { it.label },
                    selectedIndex = ScheduleViewMode.entries.indexOf(state.viewMode),
                    onSelect = { idx -> onSetViewMode(ScheduleViewMode.entries[idx]) },
                    modifier = Modifier.width(146.dp),
                )
            }
        }

        if (state.viewMode == ScheduleViewMode.DAY) {
            // 1. Date Hero Stage with live finger-follow horizontal swipe
            item(key = "day_hero") {
                DateHeroCard(
                    state = state,
                    dayResult = dayResult,
                    today = today,
                    todayIso = todayIso,
                    tomorrowIso = tomorrowIso,
                    isClassic = isClassic,
                    onShiftDay = onShiftDay,
                    onOpenCalendar = onOpenCalendar,
                )
            }

            // 2. Quick Day Nav Row (.v21-quick-nav capsule style)
            item(key = "day_nav") {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(44.dp)
                            .bounceClick(pressedScale = 0.92f) { onShiftDay(-1) }
                            .liquidGlassSurface(shape = CircleShape, tier = GlassTier.THIN),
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
                    val dateChipShape = RoundedCornerShape(999.dp)
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .height(44.dp)
                            .bounceClick(pressedScale = 0.95f, onClick = onOpenCalendar)
                            .liquidGlassSurface(shape = dateChipShape, tier = GlassTier.THIN),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 13.dp),
                        ) {
                            Icon(Icons.Rounded.CalendarMonth, contentDescription = "Календарь", tint = c.accentStrong, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(5.dp))
                            Text("Дата", color = c.text, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(44.dp)
                            .bounceClick(pressedScale = 0.92f) { onShiftDay(1) }
                            .liquidGlassSurface(shape = CircleShape, tier = GlassTier.THIN),
                    ) {
                        Icon(Icons.Rounded.ChevronRight, contentDescription = "Следующий день", tint = c.text)
                    }
                }
            }

            // 3. Live Day Spotlight Card OR Classic Timeline Bar
            if (hasDayTimelineCard) {
                if (isClassic) {
                    item(key = "classic_timeline") {
                        ClassicDayTimelineCard(
                            calls = state.data.calls,
                            now = now,
                        )
                    }
                } else {
                    item(key = "v2_spotlight") {
                        DaySpotlightCard(
                            now = now,
                            nowMinutes = nowMinutes,
                            lessons = dayResult.lessons,
                            onEditLesson = onEditLesson,
                            onJumpToSlot = { startTime ->
                                onHighlightSlot(startTime)
                                val slotIdx = slots.indexOfFirst { it.start == startTime }
                                if (slotIdx >= 0) {
                                    scope.launch { listState.animateScrollToItem((slotStartOffset + slotIdx).coerceAtLeast(0)) }
                                }
                            },
                        )
                    }
                }
            }

            // 4. Quick-Jump Steps Row (v21-day-steps) in V2
            if (hasDaySteps) {
                item(key = "day_steps") {
                    DayStepsRow(
                        slots = slots,
                        isToday = isToday,
                        nowMinutes = nowMinutes,
                        onJumpToSlot = { startTime ->
                            onHighlightSlot(startTime)
                            val slotIdx = slots.indexOfFirst { it.start == startTime }
                            if (slotIdx >= 0) {
                                scope.launch { listState.animateScrollToItem((slotStartOffset + slotIdx).coerceAtLeast(0)) }
                            }
                        },
                    )
                }
            }

            // 5. Session / Exam Events on Selected Day
            if (dayResult.exams.isNotEmpty()) {
                itemsIndexed(dayResult.exams, key = { idx, ex -> "ex_${ex.subject}_$idx" }) { _, exam ->
                    ExamInlineCard(exam = exam, onTeacherClick = onTeacherClick)
                }
            }

            // 6. Lessons Body or Empty Day
            if (slots.isEmpty()) {
                item(key = "day_empty") {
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
                }
            } else if (isClassic) {
                itemsIndexed(
                    dayResult.lessons,
                    key = { idx, l -> "cl_${state.selectedDate}_${l.start}_${l.subject}_$idx" },
                ) { _, item ->
                    ClassicLessonCard(
                        data = state.data,
                        item = item,
                        onTeacherClick = onTeacherClick,
                        onEditClick = onEditLesson,
                    )
                }
            } else {
                // V2 Rail section header (.v21-rail-head)
                if (hasRailHead) {
                    item(key = "v2_rail_head") {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 4.dp, vertical = 2.dp),
                        ) {
                            Text(
                                text = "РАСПИСАНИЕ ДНЯ",
                                color = c.muted,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 0.8.sp,
                            )
                            val firstStart = slots.firstOrNull()?.start
                            val lastEnd = slots.lastOrNull()?.end?.takeIf { it.isNotBlank() }
                            if (!firstStart.isNullOrBlank() && !lastEnd.isNullOrBlank()) {
                                Text(
                                    text = "$firstStart – $lastEnd",
                                    color = c.muted,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }
                    }
                }

                // Before-first-pair hint if today and before start
                if (hasBeforeFirstHint && firstStartMin != null) {
                    item(key = "day_before_hint") {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(start = 66.dp),
                        ) {
                            LivePulseDot(color = c.accentStrong, size = 6.dp)
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = "До первой пары · через ${ScheduleEngine.formatMinutes(firstStartMin - nowMinutes)}",
                                color = c.accentStrong,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }
                }

                itemsIndexed(
                    slots,
                    key = { idx, slot -> "slot_${state.selectedDate}_${slot.start}_$idx" },
                ) { idx, slot ->
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        LessonSlotRow(
                            data = state.data,
                            slot = slot,
                            isToday = isToday,
                            nowMinutes = nowMinutes,
                            highlighted = state.highlightedSlotStart == slot.start,
                            onTeacherClick = onTeacherClick,
                            onEditClick = onEditLesson,
                        )
                        val nextSlot = slots.getOrNull(idx + 1)
                        if (nextSlot != null && slot.end.isNotBlank() && nextSlot.start.isNotBlank()) {
                            val endM = ScheduleEngine.minutesOf(slot.end)
                            val nextM = ScheduleEngine.minutesOf(nextSlot.start)
                            val gap = nextM - endM
                            if (gap > 0) {
                                DayGapIndicator(
                                    gapMinutes = gap,
                                    fromTime = slot.end,
                                    toTime = nextSlot.start,
                                    isLiveGap = isToday && nowMinutes in endM until nextM,
                                    nowMinutes = nowMinutes,
                                )
                            }
                        }
                    }
                }

                if (isToday) {
                    val lastEnd = slots.lastOrNull()?.end
                    val lastEndMin = lastEnd?.takeIf { it.isNotBlank() }?.let { ScheduleEngine.minutesOf(it) }
                    if (lastEndMin != null && !lastEnd.isNullOrBlank()) {
                        item(key = "day_done_rail") {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(start = 64.dp, top = 2.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(c.gold),
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = if (nowMinutes >= lastEndMin) "На сегодня всё · хорошего вечера" else "Свободны с $lastEnd",
                                    color = if (nowMinutes >= lastEndMin) c.gold else c.muted,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                        }
                    }
                }
            }

            if (slots.isNotEmpty()) {
                item(key = "add_custom_lesson") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 4.dp)) {
                        val btnShape = RoundedCornerShape(20.dp)
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .bounceClick(pressedScale = 0.97f, onClick = onAddCustomLesson)
                                .liquidGlassSurface(shape = btnShape, tier = GlassTier.THIN),
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.Add, contentDescription = null, tint = c.accentStrong, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Добавить свою пару", color = c.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            }
                        }
                        Text(
                            text = "Личные изменения видны только вам",
                            color = c.muted,
                            fontSize = 11.sp,
                            modifier = Modifier.align(Alignment.CenterHorizontally),
                        )
                    }
                }
            }
        } else {
            // WEEK VIEW
            val totalPairs = weekDays.sumOf { it.third.lessons.size }
            val totalSession = weekDays.sumOf { it.third.exams.size }
            val weekType = weekDays.firstOrNull()?.third?.weekType
            val (weekMinStart, weekMaxEnd) = ScheduleEngine.weekTimeBounds(weekDays.map { it.third })

            item(key = "week_hero") {
                val weekTitle = when (weekType) {
                    "над чертой" -> "Неделя над чертой"
                    "под чертой" -> "Неделя под чертой"
                    else -> ScheduleEngine.formatWeekRange(monday, saturday)
                }
                val weekSubtitle = buildString {
                    append(ScheduleEngine.pairsLabel(totalPairs))
                    if (totalSession > 0) append(" · ${ScheduleEngine.eventsLabel(totalSession)} сессии")
                    if (!isClassic) append(" · шкала времени по дням")
                }
                ScreenHeroStage(
                    kicker = if (isClassic) weekType?.uppercase() else "НЕДЕЛЯ НА ШКАЛЕ",
                    kickerGold = weekType == "под чертой",
                    title = weekTitle,
                    subtitle = weekSubtitle,
                    artRes = R.drawable.art_flow,
                )
            }

            // < Date Range > Header + Legend
            item(key = "week_range_bar") {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    GlassCard(cornerRadius = 22.dp, tier = GlassTier.THIN, modifier = Modifier.fillMaxWidth()) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
                        ) {
                            IconButton(onClick = { onShiftDay(-1) }, modifier = Modifier.size(44.dp)) {
                                Icon(Icons.Rounded.ChevronLeft, contentDescription = "Предыдущая неделя", tint = c.text)
                            }
                            Text(
                                text = ScheduleEngine.formatWeekRange(monday, saturday),
                                color = c.text,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            IconButton(onClick = { onShiftDay(1) }, modifier = Modifier.size(44.dp)) {
                                Icon(Icons.Rounded.ChevronRight, contentDescription = "Следующая неделя", tint = c.text)
                            }
                        }
                    }

                    // Legend (Лекция / Практика / Инфочас / Зачёт) in Thin Glass pills
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    ) {
                        LegendDot(c.gold, "Лекция")
                        LegendDot(c.accentStrong, "Практика")
                        LegendDot(c.teal, "Инфочас")
                        LegendDot(c.exam, "Зачёт")
                    }
                }
            }

            itemsIndexed(weekDays, key = { _, (_, iso, _) -> "wk_$iso" }) { _, (date, iso, res) ->
                if (isClassic) {
                    ClassicWeekDayCard(
                        date = date,
                        iso = iso,
                        res = res,
                        isToday = iso == todayIso,
                        onOpenDay = { onOpenDayFromWeek(iso) },
                    )
                } else {
                    V2WeekDayCard(
                        date = date,
                        iso = iso,
                        res = res,
                        isToday = iso == todayIso,
                        nowMinutes = nowMinutes,
                        weekMinStart = weekMinStart,
                        weekMaxEnd = weekMaxEnd,
                        onOpenDay = { onOpenDayFromWeek(iso) },
                    )
                }
            }
        }
    }
}

@Composable
private fun DateHeroCard(
    state: UnicUiState,
    dayResult: DayScheduleResult,
    today: LocalDate,
    todayIso: String,
    tomorrowIso: String,
    isClassic: Boolean,
    onShiftDay: (Long) -> Unit,
    onOpenCalendar: () -> Unit,
) {
    val c = LocalUnicColors.current
    var dragAccum by remember { mutableFloatStateOf(0f) }
    val dragX = remember(dragAccum) { (dragAccum * 0.25f).coerceIn(-44f, 44f) }
    val langLabel = ScheduleEngine.langLabel(state.data, state.prefs.langCode)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer {
                translationX = dragX
                rotationZ = dragX * 0.04f
            }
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
                    onDragCancel = { dragAccum = 0f },
                )
            },
    ) {
        val shape = RoundedCornerShape(30.dp)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 22.dp)
                .liquidGlassSurface(shape = shape, tier = GlassTier.CLEAR)
                .bounceClick(pressedScale = 0.985f, onClick = onOpenCalendar)
                .padding(start = 24.dp, end = 142.dp, top = 22.dp, bottom = 22.dp),
        ) {
            AnimatedContent(
                targetState = state.selectedDate to dayResult,
                contentKey = { it.first },
                transitionSpec = {
                    val forward = state.dateDirection >= 0
                    (slideInHorizontally(spring(dampingRatio = 0.80f, stiffness = 420f)) { if (forward) it / 4 else -it / 4 } + fadeIn())
                        .togetherWith(slideOutHorizontally { if (forward) -it / 4 else it / 4 } + fadeOut())
                },
                label = "dateHeroFlip",
            ) { (iso, isoDay) ->
                val d = ScheduleEngine.fromIso(iso)
                val rel = ScheduleEngine.relativeDayLabel(iso, today)
                val weekdayName = ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(d)] ?: ""

                Column(modifier = Modifier.fillMaxWidth()) {
                    if (isClassic) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (isoDay.weekType != null) {
                                TonePill(
                                    text = isoDay.weekType.uppercase(),
                                    toneColor = if (isoDay.weekType == "над чертой") c.accentStrong else c.gold,
                                    softColor = if (isoDay.weekType == "над чертой") c.accentSoft else c.goldSoft,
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
                    } else if (iso == todayIso || iso == tomorrowIso) {
                        TonePill(
                            text = rel.uppercase(),
                            toneColor = if (iso == todayIso) c.live else c.teal,
                            softColor = if (iso == todayIso) c.liveSoft else c.tealSoft,
                        )
                        Spacer(Modifier.height(8.dp))
                    }

                    // Huge editorial stacked date number breaking with air (Mini App .date-title)
                    Text(
                        text = d.dayOfMonth.toString(),
                        color = c.text,
                        fontSize = 50.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = (-1.8).sp,
                        lineHeight = 48.sp,
                    )
                    Text(
                        text = ScheduleEngine.formatMonthGenitiveCap(d),
                        color = c.text,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = (-0.3).sp,
                    )

                    Spacer(Modifier.height(6.dp))

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                    ) {
                        Text(weekdayName, color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        if (isoDay.weekType != null) {
                            Text("·", color = c.muted, fontSize = 13.sp)
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(if (isoDay.weekType == "над чертой") c.accentStrong else c.gold),
                            )
                            Text(
                                text = isoDay.weekType,
                                color = if (isoDay.weekType == "над чертой") c.accentStrong else c.gold,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        if (!langLabel.isNullOrBlank()) {
                            Text("· $langLabel", color = c.muted, fontSize = 13.sp)
                        }
                    }

                    Spacer(Modifier.height(8.dp))
                    val summary = buildString {
                        if (isoDay.lessons.isEmpty() && isoDay.exams.isEmpty()) {
                            append("Свободный день")
                        } else {
                            if (isoDay.lessons.isNotEmpty()) {
                                append(ScheduleEngine.pairsLabel(isoDay.lessons.size))
                                val firstStart = isoDay.lessons.firstOrNull()?.start
                                val lastEnd = isoDay.lessons.lastOrNull()?.end
                                if (!firstStart.isNullOrBlank() && !lastEnd.isNullOrBlank()) {
                                    append(" · $firstStart – $lastEnd")
                                }
                            }
                            if (isoDay.exams.isNotEmpty()) {
                                if (isNotEmpty()) append(" · ")
                                append(ScheduleEngine.eventsLabel(isoDay.exams.size))
                            }
                        }
                    }
                    Text(summary, color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                }
            }
        }

        SpatialHeroArt(
            resId = R.drawable.art_orbit,
            floatAmplitude = 6.dp,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .offset(x = 6.dp, y = (-4).dp)
                .size(138.dp),
        )
    }
}

@Composable
private fun DaySpotlightCard(
    now: java.time.LocalDateTime,
    nowMinutes: Int,
    lessons: List<LessonItem>,
    onEditLesson: (LessonItem) -> Unit,
    onJumpToSlot: (String) -> Unit,
) {
    val c = LocalUnicColors.current
    val clockStr = "%02d:%02d".format(now.hour, now.minute)
    val pairs = remember(lessons) { lessons.filter { !it.exam && it.start.isNotBlank() } }
    if (pairs.isEmpty()) return

    val currentLesson = pairs.firstOrNull { l ->
        val s = ScheduleEngine.minutesOf(l.start)
        val e = l.end?.takeIf { it.isNotBlank() }?.let { ScheduleEngine.minutesOf(it) } ?: (s + 95)
        nowMinutes in s until e
    }
    val nextLesson = pairs.firstOrNull { l -> ScheduleEngine.minutesOf(l.start) > nowMinutes }
    val prevLesson = pairs.lastOrNull { l ->
        val e = l.end?.takeIf { it.isNotBlank() }?.let { ScheduleEngine.minutesOf(it) } ?: (ScheduleEngine.minutesOf(l.start) + 95)
        e <= nowMinutes
    }

    when {
        // 1. Live active lesson ("is-now")
        currentLesson != null -> {
            val startM = ScheduleEngine.minutesOf(currentLesson.start)
            val endStr = currentLesson.end?.takeIf { it.isNotBlank() } ?: ""
            val endM = if (endStr.isNotBlank()) ScheduleEngine.minutesOf(endStr) else startM + 95
            val hours = remember(currentLesson.start, endStr) {
                if (endStr.isNotBlank()) ScheduleEngine.pairHours(currentLesson.start, endStr) else emptyList()
            }
            val currentHour = hours.firstOrNull { nowMinutes >= it.fromMinutes && nowMinutes < it.toMinutes }
            val progress = ((nowMinutes - startM).toFloat() / max(1, endM - startM)).coerceIn(0f, 1f)
            val leftLabel = when {
                currentHour != null && currentHour.of == 2 ->
                    "${currentHour.n}-й час · ещё ${ScheduleEngine.formatMinutes(currentHour.toMinutes - nowMinutes)}"
                currentHour != null ->
                    "Ещё ${ScheduleEngine.formatMinutes(currentHour.toMinutes - nowMinutes)}"
                else -> "Идёт · ещё ${ScheduleEngine.formatMinutes(endM - nowMinutes)}"
            }

            GlassCard(
                cornerRadius = 26.dp,
                tier = GlassTier.CLEAR,
                tintColor = c.live,
                borderColorOverride = c.liveBorder,
                onClick = { onJumpToSlot(currentLesson.start) },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            LivePulseDot(color = c.live, size = 7.dp)
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = buildString {
                                    append("СЕЙЧАС ИДЁТ")
                                    currentLesson.pair?.let { append(" · $it-Я ПАРА") }
                                },
                                color = c.live,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = 0.6.sp,
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "${currentLesson.start}${if (endStr.isNotBlank()) " – $endStr" else ""}",
                                color = c.muted,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            if (currentLesson.ovKey != null) {
                                Spacer(Modifier.width(2.dp))
                                IconButton(
                                    onClick = { onEditLesson(currentLesson) },
                                    modifier = Modifier.size(40.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Edit,
                                        contentDescription = "Изменить",
                                        tint = c.muted,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = currentLesson.subject,
                        color = c.text,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (!currentLesson.room.isNullOrBlank()) {
                        Spacer(Modifier.height(3.dp))
                        Text("Ауд. ${currentLesson.room}", color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }

                    Spacer(Modifier.height(12.dp))
                    ShimmerProgressBar(
                        progress = progress,
                        fillColor = c.live,
                        trackColor = c.borderStrong,
                        height = 6.dp,
                    )
                    Spacer(Modifier.height(7.dp))
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text(leftLabel, color = c.live, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        if (endStr.isNotBlank()) Text("до $endStr", color = c.muted, fontSize = 12.sp)
                    }

                    if (nextLesson != null) {
                        HorizontalDivider(color = c.border, modifier = Modifier.padding(vertical = 10.dp))
                        Text(
                            text = "Далее в ${nextLesson.start}: ${nextLesson.subject}${nextLesson.room?.let { " · ауд. $it" } ?: ""}",
                            color = c.muted,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        // 2. Break between classes ("is-break")
        prevLesson != null && nextLesson != null -> {
            val prevEndStr = prevLesson.end?.takeIf { it.isNotBlank() } ?: prevLesson.start
            val breakStart = ScheduleEngine.minutesOf(prevEndStr)
            val breakEnd = ScheduleEngine.minutesOf(nextLesson.start)
            val gapLen = max(1, breakEnd - breakStart)
            val left = (breakEnd - nowMinutes).coerceAtLeast(1)
            val progress = ((nowMinutes - breakStart).toFloat() / gapLen).coerceIn(0f, 1f)

            GlassCard(
                cornerRadius = 26.dp,
                tier = GlassTier.CLEAR,
                tintColor = c.accent,
                highlightBorder = true,
                onClick = { onJumpToSlot(nextLesson.start) },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            text = "${ScheduleEngine.classifyGapLabel(gapLen).uppercase()} · ЧЕРЕЗ ${ScheduleEngine.formatMinutes(left).uppercase()}",
                            color = c.accentStrong,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 0.5.sp,
                        )
                        Text(clockStr, color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "Далее в ${nextLesson.start}: ${nextLesson.subject}",
                        color = c.text,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (!nextLesson.room.isNullOrBlank()) {
                        Spacer(Modifier.height(2.dp))
                        Text("Ауд. ${nextLesson.room}", color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    Spacer(Modifier.height(12.dp))
                    ShimmerProgressBar(
                        progress = progress,
                        fillColor = c.accentStrong,
                        trackColor = c.borderStrong,
                        height = 5.dp,
                    )
                }
            }
        }

        // 3. Before first pair ("is-soon", within 180 min)
        nextLesson != null -> {
            val left = ScheduleEngine.minutesOf(nextLesson.start) - nowMinutes
            if (left <= 180) {
                GlassCard(
                    cornerRadius = 26.dp,
                    tier = GlassTier.CLEAR,
                    tintColor = c.accent,
                    highlightBorder = true,
                    onClick = { onJumpToSlot(nextLesson.start) },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "ДО ПЕРВОЙ ПАРЫ · ЧЕРЕЗ ${ScheduleEngine.formatMinutes(left).uppercase()}",
                                color = c.accentStrong,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                            )
                            Text(nextLesson.start, color = c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = "${nextLesson.subject}${nextLesson.room?.let { " · ауд. $it" } ?: ""}",
                            color = c.text,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        // 4. All classes finished for today ("is-done")
        else -> {
            val last = pairs.last()
            val lastEnd = last.end?.takeIf { it.isNotBlank() } ?: last.start
            GlassCard(
                cornerRadius = 24.dp,
                tier = GlassTier.CLEAR,
                goldBorder = true,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 16.dp),
                ) {
                    Column {
                        Text(
                            text = "ПАРЫ ЗАКОНЧИЛИСЬ",
                            color = c.gold,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 0.6.sp,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "На сегодня всё · ${ScheduleEngine.pairsLabel(pairs.size)} позади",
                            color = c.text,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    TonePill("с $lastEnd", c.gold, c.goldSoft)
                }
            }
        }
    }
}

@Composable
private fun DayStepsRow(
    slots: List<LessonSlot>,
    isToday: Boolean,
    nowMinutes: Int,
    onJumpToSlot: (String) -> Unit,
) {
    val c = LocalUnicColors.current
    val nextStart = if (isToday) {
        slots.firstOrNull { ScheduleEngine.minutesOf(it.start) > nowMinutes }?.start
    } else null

    Row(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
    ) {
        slots.forEachIndexed { idx, slot ->
            val from = ScheduleEngine.minutesOf(slot.start)
            val to = if (slot.end.isNotBlank()) ScheduleEngine.minutesOf(slot.end) else from
            val isNow = isToday && nowMinutes in from until to
            val isDone = isToday && nowMinutes >= to
            val isNext = isToday && slot.start == nextStart
            val pairNum = slot.items.firstOrNull()?.pair ?: (idx + 1)

            val stepShape = RoundedCornerShape(16.dp)
            Box(
                modifier = Modifier
                    .alpha(if (isDone) 0.56f else 1f)
                    .heightIn(min = 44.dp)
                    .bounceClick(pressedScale = 0.94f) { onJumpToSlot(slot.start) }
                    .liquidGlassSurface(
                        shape = stepShape,
                        tier = GlassTier.THIN,
                        tintColor = when {
                            isNow -> c.live
                            isNext -> c.accent
                            else -> null
                        },
                        borderColorOverride = when {
                            isNow -> c.liveBorder
                            isNext -> c.accentBorder
                            else -> null
                        },
                    ),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 9.dp),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(22.dp)
                            .clip(RoundedCornerShape(7.dp))
                            .background(if (isNow) c.liveSoft else c.accentSoft),
                    ) {
                        Text(
                            text = pairNum.toString(),
                            color = if (isNow) c.live else c.accentStrong,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                    }
                    Text(
                        text = slot.start,
                        color = c.text,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

@Composable
private fun DayGapIndicator(
    gapMinutes: Int,
    fromTime: String,
    toTime: String,
    isLiveGap: Boolean,
    nowMinutes: Int,
) {
    val c = LocalUnicColors.current
    val isBig = gapMinutes >= 25
    val startM = ScheduleEngine.minutesOf(fromTime)
    val endM = ScheduleEngine.minutesOf(toTime)

    Column(
        verticalArrangement = Arrangement.spacedBy(4.dp),
        modifier = Modifier.padding(start = 66.dp),
    ) {
        val gapShape = RoundedCornerShape(999.dp)
        Box(
            modifier = Modifier.liquidGlassSurface(
                shape = gapShape,
                tier = GlassTier.THIN,
                tintColor = if (isBig) c.gold else null,
                borderColorOverride = if (isBig) c.goldBorder else null,
            ),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(if (isLiveGap) c.accentStrong else if (isBig) c.gold else c.muted),
                )
                Text(
                    text = "${ScheduleEngine.classifyGapLabel(gapMinutes)} · $fromTime – $toTime",
                    color = if (isBig) c.gold else c.muted,
                    fontSize = 11.sp,
                    fontWeight = if (isBig) FontWeight.Bold else FontWeight.Medium,
                )
                if (isLiveGap) {
                    Text(
                        text = "· через ${ScheduleEngine.formatMinutes(endM - nowMinutes)}",
                        color = c.accentStrong,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
        if (isLiveGap) {
            val p = ((nowMinutes - startM).toFloat() / max(1, endM - startM)).coerceIn(0f, 1f)
            ShimmerProgressBar(
                progress = p,
                fillColor = c.accentStrong,
                trackColor = c.border,
                height = 4.dp,
            )
        }
    }
}

@Composable
private fun ClassicDayTimelineCard(
    calls: List<CallSlot>,
    now: java.time.LocalDateTime,
) {
    val c = LocalUnicColors.current
    val segments = remember(calls) { ScheduleEngine.dayTimeline(calls) }
    val tNow = remember(segments, now) { ScheduleEngine.timelineNow(segments, now) }
    val liveStatus = remember(tNow) { ScheduleEngine.timelineStatus(tNow) }
    val firstStart = segments.firstOrNull()?.start ?: "08:30"
    val lastEnd = segments.lastOrNull()?.end ?: "20:55"
    val totalSpan = max(1, ScheduleEngine.minutesOf(lastEnd) - ScheduleEngine.minutesOf(firstStart))

    GlassCard(cornerRadius = 20.dp, tier = GlassTier.FROSTED, highlightBorder = tNow.current != null, modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = liveStatus ?: if (tNow.beforeStart) "До первой пары ($firstStart)" else "Занятия окончены",
                    color = if (tNow.current != null) c.live else c.accentStrong,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                )
                Text("%02d:%02d".format(now.hour, now.minute), color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            }
            Spacer(Modifier.height(10.dp))
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(10.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(c.surfaceSoft),
            ) {
                Row(modifier = Modifier.fillMaxSize()) {
                    segments.forEach { seg ->
                        val weight = ((seg.toMinutes - seg.fromMinutes).toFloat() / totalSpan).coerceAtLeast(0.01f)
                        val color = when (seg.kind) {
                            "hour" -> c.accentStrong
                            "short" -> c.gold.copy(alpha = 0.55f)
                            else -> Color.Transparent
                        }
                        Box(modifier = Modifier.weight(weight).fillMaxHeight().background(color))
                    }
                }
                if (!tNow.beforeStart && !tNow.afterEnd) {
                    Box(
                        modifier = Modifier
                            .offset(x = maxWidth * tNow.progress - 3.dp)
                            .width(6.dp)
                            .fillMaxHeight()
                            .clip(CircleShape)
                            .background(Color.White),
                    )
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                Text(firstStart, color = c.muted, fontSize = 11.sp)
                Text(lastEnd, color = c.muted, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun ExamInlineCard(
    exam: LessonItem,
    onTeacherClick: (String, String) -> Unit,
) {
    val c = LocalUnicColors.current
    GlassCard(
        cornerRadius = 20.dp,
        tier = GlassTier.FROSTED,
        goldBorder = true,
        modifier = Modifier.fillMaxWidth(),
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

@Composable
private fun DayNavChip(
    text: String,
    active: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val shape = RoundedCornerShape(999.dp)
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .height(44.dp)
            .bounceClick(pressedScale = 0.95f, onClick = onClick)
            .then(
                if (active) {
                    Modifier
                        .clip(shape)
                        .background(Brush.verticalGradient(listOf(c.accent, c.deep)))
                        .border(1.dp, Brush.verticalGradient(listOf(c.specularTop, c.accentBorder)), shape)
                } else {
                    Modifier.liquidGlassSurface(shape = shape, tier = GlassTier.THIN)
                }
            ),
    ) {
        Text(
            text = text,
            color = if (active) Color.White else c.text,
            fontSize = 13.sp,
            fontWeight = if (active) FontWeight.Bold else FontWeight.SemiBold,
            maxLines = 1,
        )
    }
}

@Composable
private fun ClassicLessonCard(
    data: ScheduleData,
    item: LessonItem,
    onTeacherClick: (String, String) -> Unit,
    onEditClick: (LessonItem) -> Unit,
) {
    val c = LocalUnicColors.current
    val toneColor = toneColorFor(if (item.exam) LessonTone.EXAM else ScheduleEngine.typeTone(item.type))
    val notes = buildList {
        if (item.variantCount > 1 && !item.from.isNullOrBlank()) add("с ${ScheduleEngine.formatShortDate(item.from)}")
        ScheduleEngine.langLabel(data, item.lang)?.let { add(it) }
        if (item.curriculum) add("по учебному плану")
        if (item.custom) add("моя пара") else if (item.edited) add("изменено вами")
    }.joinToString(" · ")

    GlassCard(cornerRadius = 18.dp, tier = GlassTier.FROSTED, highlightBorder = item.edited, modifier = Modifier.fillMaxWidth()) {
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
                    IconButton(onClick = { onEditClick(item) }, modifier = Modifier.size(40.dp)) {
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
            if (notes.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(notes, color = c.gold, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            }
        }
    }
}

@Composable
private fun LegendDot(color: Color, label: String) {
    val c = LocalUnicColors.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .liquidGlassSurface(shape = RoundedCornerShape(999.dp), tier = GlassTier.THIN)
            .padding(horizontal = 11.dp, vertical = 6.dp),
    ) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(label, color = c.text, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun V2WeekDayCard(
    date: java.time.LocalDate,
    iso: String,
    res: DayScheduleResult,
    isToday: Boolean,
    nowMinutes: Int,
    weekMinStart: Int,
    weekMaxEnd: Int,
    onOpenDay: () -> Unit,
) {
    val c = LocalUnicColors.current
    val dayName = ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(date)] ?: ""
    val span = if (res.lessons.isNotEmpty()) {
        val first = res.lessons.first().start
        val last = res.lessons.last().end ?: res.lessons.last().start
        "$first – $last"
    } else ""
    val commonSpan = max(1, weekMaxEnd - weekMinStart)

    GlassCard(
        cornerRadius = 24.dp,
        tier = GlassTier.FROSTED,
        tintColor = if (isToday) c.live else null,
        borderColorOverride = if (isToday) c.liveBorder else null,
        onClick = onOpenDay,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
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
                    Text(ScheduleEngine.formatDateLong(date), color = c.muted, fontSize = 13.sp)
                    if (isToday) TonePill("СЕГОДНЯ", c.live, c.liveSoft)
                }
                if (span.isNotBlank()) {
                    Text(span, color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            if (res.lessons.isEmpty() && res.exams.isEmpty()) {
                Spacer(Modifier.height(6.dp))
                Text("Свободный день", color = c.muted, fontSize = 13.sp)
            } else {
                if (res.lessons.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    // Proportional common-span bar (w2-bar) with vertical live cursor
                    BoxWithConstraints(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(10.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(c.surfaceSoft),
                    ) {
                        val barW = maxWidth
                        res.lessons.forEach { l ->
                            if (l.start.isNotBlank()) {
                                val s = ScheduleEngine.minutesOf(l.start)
                                val e = l.end?.takeIf { it.isNotBlank() }?.let { ScheduleEngine.minutesOf(it) } ?: (s + 95)
                                val leftFrac = ((s - weekMinStart).toFloat() / commonSpan).coerceIn(0f, 1f)
                                val widthFrac = ((e - s).toFloat() / commonSpan).coerceIn(0.03f, 1f - leftFrac)
                                Box(
                                    modifier = Modifier
                                        .offset(x = barW * leftFrac)
                                        .width(barW * widthFrac)
                                        .fillMaxHeight()
                                        .padding(horizontal = 1.dp)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(toneColorFor(ScheduleEngine.typeTone(l.type))),
                                )
                            }
                        }
                        if (isToday && nowMinutes in weekMinStart..weekMaxEnd) {
                            val nowFrac = ((nowMinutes - weekMinStart).toFloat() / commonSpan).coerceIn(0f, 1f)
                            Box(
                                modifier = Modifier
                                    .offset(x = barW * nowFrac - 1.5.dp)
                                    .width(3.dp)
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(c.live),
                            )
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))
                res.lessons.forEachIndexed { idx, l ->
                    val toneColor = toneColorFor(ScheduleEngine.typeTone(l.type))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                    ) {
                        Text(
                            text = (l.pair ?: (idx + 1)).toString(),
                            color = toneColor,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            modifier = Modifier.width(16.dp),
                        )
                        Text(
                            text = l.start,
                            color = c.muted,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.width(44.dp),
                        )
                        Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(toneColor))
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
                            modifier = Modifier.width(60.dp),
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

@Composable
private fun ClassicWeekDayCard(
    date: java.time.LocalDate,
    iso: String,
    res: DayScheduleResult,
    isToday: Boolean,
    onOpenDay: () -> Unit,
) {
    val c = LocalUnicColors.current
    val dayName = ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(date)] ?: ""
    GlassCard(
        cornerRadius = 20.dp,
        tier = GlassTier.FROSTED,
        highlightBorder = isToday,
        onClick = onOpenDay,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "$dayName · ${ScheduleEngine.formatDateLong(date)}",
                    color = if (isToday) c.accentStrong else c.text,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                if (isToday) TonePill("СЕГОДНЯ", c.live, c.liveSoft)
            }
            Spacer(Modifier.height(8.dp))
            if (res.lessons.isEmpty() && res.exams.isEmpty()) {
                Text("Нет пар", color = c.muted, fontSize = 13.sp)
            } else {
                res.lessons.forEach { l ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                    ) {
                        Text(l.start, color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(46.dp))
                        Text(l.subject, color = c.text, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        if (!l.room.isNullOrBlank()) Text(l.room, color = c.muted, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}
