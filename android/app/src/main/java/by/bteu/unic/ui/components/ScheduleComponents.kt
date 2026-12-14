package by.bteu.unic.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import by.bteu.unic.ui.motion.*
import by.bteu.unic.ui.theme.LocalUnicColors
import by.bteu.unic.ui.theme.hueFilterFor
import java.time.LocalDate
import java.time.YearMonth
import kotlin.math.max

@Composable
fun UnicBrandPill(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val c = LocalUnicColors.current
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = c.surfaceGlass,
        border = BorderStroke(1.dp, c.borderStrong),
        modifier = modifier.then(if (onClick != null) Modifier.clip(RoundedCornerShape(999.dp)).clickable(onClick = onClick) else Modifier),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(start = 8.dp, end = 12.dp, top = 5.dp, bottom = 5.dp),
        ) {
            Image(
                painter = painterResource(R.drawable.art_ribbon),
                contentDescription = null,
                colorFilter = hueFilterFor(c.hueDegrees, c.hueSat),
                modifier = Modifier.size(22.dp),
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = "UNIC",
                color = c.text,
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 1.sp,
            )
        }
    }
}

@Composable
fun TonePill(
    text: String,
    toneColor: Color,
    softColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = softColor,
        border = BorderStroke(1.dp, toneColor.copy(alpha = 0.36f)),
        modifier = modifier,
    ) {
        Text(
            text = text,
            color = toneColor,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.5.sp,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

@Composable
fun ScreenHeroStage(
    kicker: String?,
    kickerGold: Boolean = false,
    title: String,
    subtitle: String,
    @DrawableRes artRes: Int,
    onBack: (() -> Unit)? = null,
    onTitleTap: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(
                Brush.linearGradient(
                    listOf(
                        c.accent.copy(alpha = if (c.isLight) 0.14f else 0.24f),
                        c.surfaceGlass,
                    )
                )
            )
            .border(1.dp, c.borderStrong, RoundedCornerShape(28.dp))
            .padding(horizontal = 20.dp, vertical = 18.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (onBack != null) {
                        Surface(
                            onClick = onBack,
                            shape = CircleShape,
                            color = c.surfaceStrong,
                            border = BorderStroke(1.dp, c.borderStrong),
                            modifier = Modifier.size(38.dp),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Rounded.ChevronLeft, contentDescription = "Назад", tint = c.text)
                            }
                        }
                        Spacer(Modifier.width(12.dp))
                    } else if (!kicker.isNullOrBlank()) {
                        TonePill(
                            text = kicker.uppercase(),
                            toneColor = if (kickerGold) c.gold else c.accentStrong,
                            softColor = if (kickerGold) c.goldSoft else c.accentSoft,
                        )
                    }
                }
                Spacer(Modifier.height(if (onBack != null) 10.dp else 8.dp))
                Text(
                    text = title,
                    color = c.text,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.5).sp,
                    modifier = if (onTitleTap != null) Modifier.clickable(onClick = onTitleTap) else Modifier,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = subtitle,
                    color = c.muted,
                    fontSize = 13.sp,
                    lineHeight = 18.sp,
                )
            }
            SpatialHeroArt(
                resId = artRes,
                modifier = Modifier.size(104.dp),
            )
        }
    }
}

@Composable
fun HolidayBannerCard(
    greeting: HolidayGreetingState,
    collapsed: Boolean,
    onToggleCollapse: () -> Unit,
    onSnowflakeTap: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val chevronRot by animateFloatAsState(
        targetValue = if (collapsed) 0f else 180f,
        animationSpec = spring(dampingRatio = 0.7f),
        label = "chevronRot",
    )
    var twinkleSpin by remember { mutableFloatStateOf(0f) }
    val spinAnim by animateFloatAsState(
        targetValue = twinkleSpin,
        animationSpec = spring(dampingRatio = 0.45f, stiffness = 220f),
        label = "snowSpin",
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(
                Brush.linearGradient(
                    listOf(
                        c.accent.copy(alpha = if (c.isLight) 0.86f else 0.74f),
                        c.deep.copy(alpha = 0.92f),
                    )
                )
            )
            .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(22.dp))
            .clickable { if (collapsed) onToggleCollapse() },
    ) {
        if (greeting.variant == "snow" || greeting.variant == "gold") {
            HolidaySnowCanvas(modifier = Modifier.matchParentSize())
        }

        Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.14f))
                        .clickable {
                            twinkleSpin += 360f
                            onSnowflakeTap()
                        },
                ) {
                    Image(
                        painter = painterResource(R.drawable.art_winter_crystal),
                        contentDescription = "Показать блеск снежинки",
                        colorFilter = hueFilterFor(c.hueDegrees, c.hueSat),
                        modifier = Modifier
                            .size(34.dp)
                            .graphicsLayer { rotationZ = spinAnim },
                    )
                }
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (collapsed && greeting.num.isNotBlank()) "${greeting.num} ${greeting.label}" else greeting.title,
                        color = Color.White,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = if (collapsed) 1 else 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                IconButton(onClick = onToggleCollapse, modifier = Modifier.size(32.dp)) {
                    Icon(
                        imageVector = Icons.Rounded.KeyboardArrowDown,
                        contentDescription = if (collapsed) "Развернуть" else "Свернуть",
                        tint = Color.White,
                        modifier = Modifier.rotate(chevronRot),
                    )
                }
            }

            AnimatedVisibility(
                visible = !collapsed,
                enter = expandVertically(spring(dampingRatio = 0.78f, stiffness = 360f)) + fadeIn(),
                exit = shrinkVertically(spring(stiffness = 420f)) + fadeOut(),
            ) {
                Column(modifier = Modifier.padding(top = 8.dp, start = 52.dp)) {
                    Text(
                        text = greeting.text,
                        color = Color.White.copy(alpha = 0.90f),
                        fontSize = 13.sp,
                        lineHeight = 18.sp,
                    )
                    if (greeting.extra.isNotBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = greeting.extra,
                            color = Color(0xFFF6D98B),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    if (greeting.num.isNotBlank() || greeting.label.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = Color.White.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f)),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                            ) {
                                if (greeting.num.isNotBlank()) {
                                    Text(
                                        text = greeting.num,
                                        color = Color(0xFFF7DA8E),
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                    )
                                    Spacer(Modifier.width(6.dp))
                                }
                                Text(
                                    text = greeting.label,
                                    color = Color.White,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SpatialEmptyCard(
    kind: SpatialKind,
    title: String,
    subtitle: String,
    primaryActionText: String? = null,
    onPrimaryAction: (() -> Unit)? = null,
    secondaryActionText: String? = null,
    onSecondaryAction: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val artRes = when (kind) {
        SpatialKind.SEARCH -> R.drawable.art_search
        SpatialKind.CHILL -> R.drawable.art_flow
        SpatialKind.EXAMS -> R.drawable.art_crystal
        SpatialKind.CALLS -> R.drawable.art_calls
        SpatialKind.SIGNAL -> R.drawable.art_ribbon
    }

    GlassCard(modifier = modifier.fillMaxWidth()) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 28.dp),
        ) {
            SpatialHeroArt(
                resId = artRes,
                modifier = Modifier.size(124.dp),
            )
            Spacer(Modifier.height(14.dp))
            Text(
                text = title,
                color = c.text,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = subtitle,
                color = c.muted,
                fontSize = 13.sp,
                lineHeight = 18.sp,
                textAlign = TextAlign.Center,
            )
            if (primaryActionText != null || secondaryActionText != null) {
                Spacer(Modifier.height(18.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (primaryActionText != null && onPrimaryAction != null) {
                        Button(
                            onClick = onPrimaryAction,
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                        ) {
                            Text(primaryActionText, fontWeight = FontWeight.Bold)
                        }
                    }
                    if (secondaryActionText != null && onSecondaryAction != null) {
                        OutlinedButton(
                            onClick = onSecondaryAction,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, c.borderStrong),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = c.text),
                        ) {
                            Text(secondaryActionText, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun toneColorFor(tone: LessonTone): Color {
    val c = LocalUnicColors.current
    return when (tone) {
        LessonTone.LECTURE -> c.gold
        LessonTone.PRACTICE -> c.accentStrong
        LessonTone.INFO -> c.teal
        LessonTone.EXAM -> c.exam
    }
}

@Composable
fun LessonSlotRow(
    slot: LessonSlot,
    isToday: Boolean,
    nowMinutes: Int,
    onTeacherClick: (String, String) -> Unit,
    onEditClick: (LessonItem) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val allExams = slot.items.all { it.exam }
    val from = ScheduleEngine.minutesOf(slot.start)
    val to = if (slot.end.isNotBlank()) ScheduleEngine.minutesOf(slot.end) else from
    val state = when {
        !isToday || allExams -> ""
        nowMinutes >= to -> "done"
        nowMinutes >= from -> "now"
        else -> ""
    }
    val hours = remember(slot.start, slot.end) {
        if (slot.start.isNotBlank() && slot.end.isNotBlank()) ScheduleEngine.pairHours(slot.start, slot.end)
        else emptyList()
    }

    Row(
        verticalAlignment = Alignment.Top,
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (state == "done") 0.64f else 1f),
    ) {
        // Left Time Column with Live Fluid Academic Hour Progress
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.width(54.dp).padding(top = 6.dp),
        ) {
            Text(
                text = slot.start,
                color = if (state == "now") c.live else c.text,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
            )
            if (hours.isNotEmpty()) {
                Spacer(Modifier.height(6.dp))
                Column(
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    hours.forEach { h ->
                        val rawFill = when (state) {
                            "done" -> 1f
                            "now" -> ((nowMinutes - h.fromMinutes).toFloat() / max(1, h.toMinutes - h.fromMinutes)).coerceIn(0f, 1f)
                            else -> 0f
                        }
                        val fill by animateFloatAsState(
                            targetValue = rawFill,
                            animationSpec = spring(stiffness = Spring.StiffnessLow),
                            label = "hourFill",
                        )
                        Box(
                            modifier = Modifier
                                .width(4.dp)
                                .height(if (hours.size == 2) 24.dp else 44.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(c.borderStrong),
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .fillMaxHeight(fill)
                                    .background(if (state == "now") c.live else c.accentStrong),
                            )
                        }
                    }
                }
            }
            if (slot.end.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = slot.end,
                    color = c.muted,
                    fontSize = 11.sp,
                )
            }
        }

        Spacer(Modifier.width(10.dp))

        // Cards Column
        Column(
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.weight(1f),
        ) {
            slot.items.forEach { item ->
                val tone = if (item.exam) LessonTone.EXAM else ScheduleEngine.typeTone(item.type)
                val toneColor = toneColorFor(tone)
                val notes = listOfNotNull(
                    item.from?.takeIf { !item.session && !item.curriculum }?.let { "с ${formatShortDate(it)}" },
                    if (item.curriculum) "по учебному плану" else null,
                    if (item.custom) "моя пара" else if (item.edited) "изменено вами" else null,
                ).joinToString(" · ")

                GlassCard(
                    cornerRadius = 20.dp,
                    highlightBorder = state == "now" || item.edited,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(toneColor),
                                )
                                Spacer(Modifier.width(7.dp))
                                Text(
                                    text = item.type ?: if (item.exam) "Зачёт" else "Пара",
                                    color = toneColor,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                if (item.pair != null) {
                                    Text(
                                        text = " · ${item.pair}-я пара",
                                        color = c.muted,
                                        fontSize = 12.sp,
                                    )
                                }
                            }
                            if (!item.exam && item.ovKey != null) {
                                IconButton(
                                    onClick = { onEditClick(item) },
                                    modifier = Modifier.size(28.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Edit,
                                        contentDescription = "Изменить пару",
                                        tint = c.muted,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = item.subject.ifBlank { "Пара" },
                            color = c.text,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            lineHeight = 20.sp,
                        )

                        val parts = remember(item.teacher) { ScheduleEngine.teacherParts(item.teacher) }
                        if (!item.room.isNullOrBlank() || parts.isNotEmpty() || !item.subgroup.isNullOrBlank()) {
                            Spacer(Modifier.height(8.dp))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            ) {
                                if (!item.room.isNullOrBlank()) {
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = c.accentSoft,
                                        border = BorderStroke(1.dp, c.accentBorder),
                                    ) {
                                        Text(
                                            text = item.room,
                                            color = c.accentStrong,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                        )
                                    }
                                }
                                if (!item.subgroup.isNullOrBlank()) {
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = c.surfaceSoft,
                                        border = BorderStroke(1.dp, c.border),
                                    ) {
                                        Text(
                                            text = item.subgroup,
                                            color = c.muted,
                                            fontSize = 11.sp,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                        )
                                    }
                                }
                                parts.forEach { part ->
                                    if (part.key != null) {
                                        Text(
                                            text = part.text,
                                            color = c.accentStrong,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(8.dp))
                                                .clickable { onTeacherClick(part.key, part.text) }
                                                .padding(horizontal = 4.dp, vertical = 2.dp),
                                        )
                                    } else if (part.text.isNotBlank()) {
                                        Text(part.text.trim(), color = c.muted, fontSize = 12.sp)
                                    }
                                }
                            }
                        }

                        if (notes.isNotBlank()) {
                            Spacer(Modifier.height(6.dp))
                            Text(notes, color = c.gold, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                        }

                        if (state == "now" && !item.end.isNullOrBlank()) {
                            val currentHour = hours.firstOrNull { nowMinutes >= it.fromMinutes && nowMinutes < it.toMinutes }
                            val label = when {
                                currentHour != null && currentHour.of == 2 ->
                                    "${currentHour.n}-й час · ещё ${ScheduleEngine.formatMinutes(currentHour.toMinutes - nowMinutes)}"
                                currentHour != null ->
                                    "Ещё ${ScheduleEngine.formatMinutes(currentHour.toMinutes - nowMinutes)}"
                                else -> {
                                    val nextH = hours.firstOrNull { it.fromMinutes > nowMinutes }
                                    if (nextH != null) "Перемена · ещё ${ScheduleEngine.formatMinutes(nextH.fromMinutes - nowMinutes)}"
                                    else "Заканчивается"
                                }
                            }
                            Spacer(Modifier.height(8.dp))
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(label, color = c.live, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                Text("до ${item.end}", color = c.muted, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatShortDate(iso: String): String {
    val parts = iso.split("-")
    return if (parts.size == 3) "${parts[2]}.${parts[1]}.${parts[0].takeLast(2)}" else iso
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomCalendarSheet(
    data: ScheduleData,
    groupName: String?,
    langCode: String?,
    overrides: List<PersonalOverride>,
    selectedIso: String,
    today: LocalDate,
    onSelectDate: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    val initialDate = remember(selectedIso) { ScheduleEngine.fromIso(selectedIso) }
    var visibleMonth by remember { mutableStateOf(YearMonth.of(initialDate.year, initialDate.monthValue)) }
    var draftIso by remember { mutableStateOf(selectedIso) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = c.surface,
        contentColor = c.text,
        dragHandle = null,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Box(modifier = Modifier.fillMaxWidth()) {
            SpatialHeroArt(
                resId = R.drawable.art_orbit,
                interactive = false,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 12.dp, top = 6.dp)
                    .size(110.dp)
                    .alpha(0.38f),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp, vertical = 18.dp),
            ) {
                val draftDate = ScheduleEngine.fromIso(draftIso)
                val daySchedule = remember(draftIso, groupName, langCode, overrides) {
                    val base = ScheduleEngine.scheduleFor(data, groupName, draftIso, langCode)
                    val merged = ScheduleEngine.applyOverrides(base.lessons, draftIso, base.weekType, overrides, groupName)
                    base.copy(lessons = merged)
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Text(
                            text = draftDate.dayOfMonth.toString(),
                            color = c.accentStrong,
                            fontSize = 40.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text("Выбор даты", color = c.muted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                            Text(
                                text = "${ScheduleEngine.formatDateLong(draftDate)} · ${ScheduleEngine.DAY_NAMES[ScheduleEngine.isoWeekday(draftDate)]}",
                                color = c.text,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            val sub = buildString {
                                append(daySchedule.weekType ?: "")
                                if (daySchedule.lessons.isNotEmpty()) append(" · ${ScheduleEngine.pairsLabel(daySchedule.lessons.size)}")
                                if (daySchedule.exams.isNotEmpty()) append(" · ${ScheduleEngine.eventsLabel(daySchedule.exams.size)}")
                            }
                            Text(sub.trim(' ', '·'), color = c.muted, fontSize = 12.sp)
                        }
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.Close, contentDescription = "Закрыть", tint = c.muted)
                    }
                }

                Spacer(Modifier.height(14.dp))

                // Month bar
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = ScheduleEngine.formatMonthTitle(visibleMonth.year, visibleMonth.monthValue),
                        color = c.text,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilledTonalIconButton(
                            onClick = { visibleMonth = visibleMonth.minusMonths(1) },
                            colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = c.surfaceSoft),
                            modifier = Modifier.size(36.dp),
                        ) {
                            Icon(Icons.Rounded.ChevronLeft, contentDescription = "Предыдущий месяц", tint = c.text)
                        }
                        FilledTonalIconButton(
                            onClick = { visibleMonth = visibleMonth.plusMonths(1) },
                            colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = c.surfaceSoft),
                            modifier = Modifier.size(36.dp),
                        ) {
                            Icon(Icons.Rounded.ChevronRight, contentDescription = "Следующий месяц", tint = c.text)
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))

                Row(modifier = Modifier.fillMaxWidth()) {
                    listOf("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс").forEach { d ->
                        Text(
                            text = d,
                            color = c.muted,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }

                Spacer(Modifier.height(6.dp))

                AnimatedContent(
                    targetState = visibleMonth,
                    transitionSpec = {
                        val forward = targetState > initialState
                        (slideInHorizontally(spring(stiffness = 380f)) { if (forward) it / 3 else -it / 3 } + fadeIn())
                            .togetherWith(slideOutHorizontally { if (forward) -it / 3 else it / 3 } + fadeOut())
                    },
                    label = "calMonthSlide",
                ) { month ->
                    val firstDay = month.atDay(1)
                    val offset = firstDay.dayOfWeek.value - 1
                    val daysInMonth = month.lengthOfMonth()
                    val rows = ((offset + daysInMonth) + 6) / 7

                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (row in 0 until rows) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                for (col in 0 until 7) {
                                    val dayNum = row * 7 + col - offset + 1
                                    if (dayNum < 1 || dayNum > daysInMonth) {
                                        Spacer(Modifier.weight(1f).height(44.dp))
                                    } else {
                                        val date = month.atDay(dayNum)
                                        val iso = ScheduleEngine.toIso(date)
                                        val isSelected = iso == draftIso
                                        val isToday = date == today
                                        val res = remember(iso, groupName, langCode) {
                                            ScheduleEngine.scheduleFor(data, groupName, iso, langCode)
                                        }
                                        val pairCount = res.lessons.size.coerceAtMost(4)
                                        val hasExam = res.exams.isNotEmpty()

                                        Column(
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.Center,
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(44.dp)
                                                .clip(RoundedCornerShape(14.dp))
                                                .background(
                                                    when {
                                                        isSelected -> c.accent
                                                        isToday -> c.accentSoft
                                                        else -> Color.Transparent
                                                    }
                                                )
                                                .border(
                                                    width = if (isToday && !isSelected) 1.dp else 0.dp,
                                                    color = if (isToday && !isSelected) c.accentBorder else Color.Transparent,
                                                    shape = RoundedCornerShape(14.dp),
                                                )
                                                .clickable { draftIso = iso },
                                        ) {
                                            Text(
                                                text = dayNum.toString(),
                                                color = if (isSelected) Color.White else if (col >= 5) c.accentStrong else c.text,
                                                fontSize = 13.sp,
                                                fontWeight = if (isSelected || isToday) FontWeight.Bold else FontWeight.Medium,
                                            )
                                            if (pairCount > 0 || hasExam) {
                                                Spacer(Modifier.height(2.dp))
                                                Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                                    repeat(pairCount) {
                                                        Box(
                                                            modifier = Modifier
                                                                .size(3.5.dp)
                                                                .clip(CircleShape)
                                                                .background(if (isSelected) Color.White.copy(alpha = 0.88f) else c.accentStrong),
                                                        )
                                                    }
                                                    if (hasExam) {
                                                        Box(
                                                            modifier = Modifier
                                                                .size(4.dp)
                                                                .clip(CircleShape)
                                                                .background(c.gold),
                                                        )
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

                Spacer(Modifier.height(14.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    OutlinedButton(
                        onClick = {
                            val tIso = ScheduleEngine.toIso(today)
                            draftIso = tIso
                            visibleMonth = YearMonth.of(today.year, today.monthValue)
                        },
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, c.borderStrong),
                        modifier = Modifier.height(46.dp),
                    ) {
                        Text("Сегодня", color = c.text)
                    }
                    Button(
                        onClick = {
                            onSelectDate(draftIso)
                            onDismiss()
                        },
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                        modifier = Modifier.weight(1f).height(46.dp),
                    ) {
                        Text("Показать день", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeacherScheduleSheet(
    data: ScheduleData,
    teacherKey: String,
    teacherLabel: String,
    today: LocalDate,
    nowMinutes: Int,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    val todayIso = ScheduleEngine.toIso(today)
    val days = remember(data, teacherKey, todayIso) {
        ScheduleEngine.teacherRange(data, teacherKey, todayIso, days = 7).filter { it.items.isNotEmpty() }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = c.surface,
        contentColor = c.text,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Image(
                    painter = painterResource(R.drawable.art_crystal),
                    contentDescription = null,
                    colorFilter = hueFilterFor(c.hueDegrees, c.hueSat),
                    modifier = Modifier.size(44.dp),
                )
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("ПРЕПОДАВАТЕЛЬ · 7 ДНЕЙ", color = c.accentStrong, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Text(teacherLabel, color = c.text, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
            Spacer(Modifier.height(14.dp))
            if (days.isEmpty()) {
                SpatialEmptyCard(
                    kind = SpatialKind.CHILL,
                    title = "Занятий на ближайшую неделю нет",
                    subtitle = "В стабильном расписании для преподавателя на эти 7 дней пары не найдены.",
                )
            } else {
                days.forEach { day ->
                    val d = ScheduleEngine.fromIso(day.iso)
                    val isToday = day.iso == todayIso
                    GlassCard(
                        cornerRadius = 20.dp,
                        highlightBorder = isToday,
                        modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp),
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text(
                                text = "${ScheduleEngine.relativeDayLabel(day.iso, today)} · ${ScheduleEngine.formatDateLong(d)}",
                                color = if (isToday) c.accentStrong else c.text,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Spacer(Modifier.height(8.dp))
                            day.items.forEach { item ->
                                val live = isToday && !item.exam && !item.end.isNullOrBlank() &&
                                    nowMinutes >= ScheduleEngine.minutesOf(item.start) &&
                                    nowMinutes <= ScheduleEngine.minutesOf(item.end)
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 4.dp),
                                ) {
                                    Text(
                                        text = item.start,
                                        color = if (live) c.live else c.accentStrong,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.width(44.dp),
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(item.subject, color = c.text, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                        Text(
                                            text = listOfNotNull(item.type, item.room, item.groups.joinToString(", ")).joinToString(" · "),
                                            color = c.muted,
                                            fontSize = 11.sp,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.height(14.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LessonEditSheet(
    lesson: LessonItem?,
    isNewMode: Boolean,
    selectedIso: String,
    onSave: (subject: String, start: String, end: String, type: String, room: String, teacher: String, scope: OverrideScope) -> Unit,
    onHide: (scope: OverrideScope) -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    var subject by remember(lesson, isNewMode) { mutableStateOf(lesson?.subject ?: "") }
    var start by remember(lesson, isNewMode) { mutableStateOf(lesson?.start?.ifBlank { "09:00" } ?: "09:00") }
    var end by remember(lesson, isNewMode) { mutableStateOf(lesson?.end ?: "10:35") }
    var type by remember(lesson, isNewMode) { mutableStateOf(lesson?.type ?: "Практика") }
    var room by remember(lesson, isNewMode) { mutableStateOf(lesson?.room ?: "") }
    var teacher by remember(lesson, isNewMode) { mutableStateOf(lesson?.teacher ?: "") }
    var scope by remember { mutableStateOf(OverrideScope.DATE) }
    var error by remember { mutableStateOf<String?>(null) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = c.surface,
        contentColor = c.text,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 10.dp),
        ) {
            TonePill("ЛИЧНОЕ РАСПИСАНИЕ", c.accentStrong, c.accentSoft)
            Spacer(Modifier.height(8.dp))
            Text(
                text = if (isNewMode) "Добавить свою пару" else "Изменить пару",
                color = c.text,
                fontSize = 20.sp,
                fontWeight = FontWeight.ExtraBold,
            )
            Text("Эти изменения видны только на этом устройстве ($selectedIso).", color = c.muted, fontSize = 12.sp)
            Spacer(Modifier.height(14.dp))

            OutlinedTextField(
                value = subject,
                onValueChange = { subject = it; error = null },
                label = { Text("Предмет") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedTextField(
                    value = start,
                    onValueChange = { start = it; error = null },
                    label = { Text("Начало (ЧЧ:ММ)") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = end,
                    onValueChange = { end = it; error = null },
                    label = { Text("Конец (ЧЧ:ММ)") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedTextField(
                    value = type,
                    onValueChange = { type = it },
                    label = { Text("Тип") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = room,
                    onValueChange = { room = it },
                    label = { Text("Аудитория") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
            }
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = teacher,
                onValueChange = { teacher = it },
                label = { Text("Преподаватель") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(12.dp))
            Text("Область действия", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(6.dp))
            OverrideScope.entries.forEach { sc ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { scope = sc }
                        .padding(vertical = 6.dp),
                ) {
                    RadioButton(selected = scope == sc, onClick = { scope = sc })
                    Text(sc.label, color = c.text, fontSize = 14.sp)
                }
            }

            if (error != null) {
                Text(error!!, color = c.exam, fontSize = 12.sp, modifier = Modifier.padding(vertical = 4.dp))
            }

            Spacer(Modifier.height(10.dp))
            Button(
                onClick = {
                    val timeRegex = Regex("^([01]\\d|2[0-3]):[0-5]\\d$")
                    when {
                        subject.trim().isEmpty() -> error = "Укажите название пары"
                        !timeRegex.matches(start.trim()) || !timeRegex.matches(end.trim()) -> error = "Время в формате ЧЧ:ММ"
                        ScheduleEngine.minutesOf(end.trim()) <= ScheduleEngine.minutesOf(start.trim()) -> error = "Конец должен быть позже начала"
                        else -> onSave(subject, start, end, type, room, teacher, scope)
                    }
                },
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                modifier = Modifier.fillMaxWidth().height(48.dp),
            ) {
                Text("Сохранить", fontWeight = FontWeight.Bold)
            }
            if (!isNewMode && lesson != null) {
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { onHide(scope) },
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, c.exam.copy(alpha = 0.45f)),
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                ) {
                    Text(if (lesson.custom) "Удалить мою пару" else "Скрыть пару", color = c.exam)
                }
            }
            Spacer(Modifier.height(14.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OverridesListSheet(
    groupName: String?,
    overrides: List<PersonalOverride>,
    onDelete: (String) -> Unit,
    onClearAll: () -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    val items = remember(overrides, groupName) { overrides.filter { it.group == groupName } }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = c.surface,
        contentColor = c.text,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 10.dp),
        ) {
            TonePill("ВАШИ ИЗМЕНЕНИЯ", c.accentStrong, c.accentSoft)
            Spacer(Modifier.height(8.dp))
            Text("Мои правки расписания", color = c.text, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(10.dp))
            if (items.isEmpty()) {
                Text("Пока нет личных правок для этой группы.", color = c.muted, fontSize = 14.sp)
            } else {
                items.forEach { item ->
                    GlassCard(cornerRadius = 16.dp, modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(12.dp),
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(item.fields.subject ?: item.title ?: "Пара", color = c.text, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                                val kindText = when (item.kind) {
                                    "add" -> "Добавлена"
                                    "hide" -> "Скрыта"
                                    else -> "Изменена"
                                }
                                Text("$kindText · ${item.date ?: "повторяется"}", color = c.muted, fontSize = 12.sp)
                            }
                            IconButton(onClick = { onDelete(item.id) }) {
                                Icon(Icons.Rounded.DeleteOutline, contentDescription = "Удалить", tint = c.exam)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(6.dp))
                OutlinedButton(
                    onClick = onClearAll,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Очистить все правки группы", color = c.exam)
                }
            }
            Spacer(Modifier.height(14.dp))
        }
    }
}
