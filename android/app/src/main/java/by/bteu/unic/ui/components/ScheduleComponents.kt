package by.bteu.unic.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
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

/**
 * Круглая стеклянная эмблема UNIC v2 для верхней панели расписания (как .unic-topbar-mark).
 */
@Composable
fun UnicTopbarMark(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val c = LocalUnicColors.current
    val shape = CircleShape
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .size(44.dp)
            .then(if (onClick != null) Modifier.bounceClick(pressedScale = 0.92f, onClick = onClick) else Modifier)
            .liquidGlassSurface(
                shape = shape,
                tier = GlassTier.THIN,
                tintColor = c.accentStrong,
            ),
    ) {
        Image(
            painter = painterResource(R.drawable.art_ribbon),
            contentDescription = "UNIC",
            colorFilter = hueFilterFor(c.hueDegrees, c.hueSat),
            modifier = Modifier.size(27.dp),
        )
    }
}

@Composable
fun UnicBrandPill(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val c = LocalUnicColors.current
    val shape = RoundedCornerShape(999.dp)
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .then(if (onClick != null) Modifier.bounceClick(onClick = onClick) else Modifier)
            .liquidGlassSurface(shape = shape, tier = GlassTier.THIN)
            .padding(start = 9.dp, end = 14.dp, top = 6.dp, bottom = 6.dp),
    ) {
        Image(
            painter = painterResource(R.drawable.art_ribbon),
            contentDescription = null,
            colorFilter = hueFilterFor(c.hueDegrees, c.hueSat),
            modifier = Modifier.size(23.dp),
        )
        Spacer(Modifier.width(7.dp))
        Text(
            text = "UNIC",
            color = c.text,
            fontSize = 13.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 1.2.sp,
        )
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
            letterSpacing = 0.6.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

/**
 * Стеклянный контейнер для BottomSheet в стиле Mini App (.sheet / .calendar-sheet).
 */
@Composable
fun SheetGlassContainer(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = LocalUnicColors.current
    val shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .drawWithCache {
                val baseBrush = Brush.verticalGradient(
                    colors = if (c.isLight) {
                        listOf(Color.White.copy(alpha = 0.96f), c.bg.copy(alpha = 0.97f))
                    } else {
                        listOf(c.surface.copy(alpha = 0.95f), c.bg.copy(alpha = 0.98f))
                    }
                )
                val accentGlow = Brush.radialGradient(
                    colors = listOf(
                        c.accent.copy(alpha = if (c.isLight) 0.14f else 0.22f),
                        Color.Transparent,
                    ),
                    center = Offset(size.width * 0.88f, size.height * 0.04f),
                    radius = size.width * 0.68f,
                )
                onDrawBehind {
                    drawRect(brush = baseBrush)
                    drawRect(brush = accentGlow)
                }
            }
            .border(1.dp, Brush.verticalGradient(listOf(c.specularTop, c.glassFrostedBorder)), shape),
        content = content,
    )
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
    Box(modifier = modifier.fillMaxWidth()) {
        GlassCard(
            tier = GlassTier.CLEAR,
            cornerRadius = 28.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp)
                .defaultMinSize(minHeight = 136.dp),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 22.dp, top = 22.dp, bottom = 22.dp, end = 128.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (onBack != null) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(44.dp)
                                .bounceClick(pressedScale = 0.92f, onClick = onBack)
                                .liquidGlassSurface(shape = CircleShape, tier = GlassTier.THIN),
                        ) {
                            Icon(Icons.Rounded.ChevronLeft, contentDescription = "Назад", tint = c.text)
                        }
                    } else if (!kicker.isNullOrBlank()) {
                        TonePill(
                            text = kicker.uppercase(),
                            toneColor = if (kickerGold) c.gold else c.accentStrong,
                            softColor = if (kickerGold) c.goldSoft else c.accentSoft,
                        )
                    }
                }
                Spacer(Modifier.height(if (onBack != null) 12.dp else 10.dp))
                Text(
                    text = title,
                    color = c.text,
                    fontSize = 25.sp,
                    fontWeight = FontWeight.ExtraBold,
                    lineHeight = 29.sp,
                    letterSpacing = (-0.6).sp,
                    modifier = if (onTitleTap != null) Modifier.clickable(onClick = onTitleTap) else Modifier,
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = subtitle,
                    color = c.muted,
                    fontSize = 14.sp,
                    lineHeight = 19.sp,
                )
            }
        }
        SpatialHeroArt(
            resId = artRes,
            floatAmplitude = 5.dp,
            modifier = Modifier
                .align(Alignment.CenterEnd)
                .offset(x = (-2).dp)
                .size(126.dp),
        )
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

    val bannerShape = RoundedCornerShape(24.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(bannerShape)
            .background(
                Brush.linearGradient(
                    listOf(
                        c.deep.copy(alpha = 0.92f),
                        c.accent.copy(alpha = if (c.isLight) 0.84f else 0.76f),
                    )
                )
            )
            .border(1.dp, Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.34f), c.accentBorder)), bannerShape)
            .clickable { if (collapsed) onToggleCollapse() },
    ) {
        if (!collapsed && (greeting.variant == "snow" || greeting.variant == "gold" || greeting.variant == "festive")) {
            HolidaySnowCanvas(modifier = Modifier.matchParentSize())
        }

        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 13.dp)) {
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
                        .bounceClick(pressedScale = 0.88f) {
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
                IconButton(onClick = onToggleCollapse, modifier = Modifier.size(44.dp)) {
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

    GlassCard(tier = GlassTier.CLEAR, cornerRadius = 28.dp, modifier = modifier.fillMaxWidth()) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 26.dp, vertical = 32.dp),
        ) {
            SpatialHeroArt(
                resId = artRes,
                modifier = Modifier.size(132.dp),
            )
            Spacer(Modifier.height(16.dp))
            Text(
                text = title,
                color = c.text,
                fontSize = 19.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = subtitle,
                color = c.muted,
                fontSize = 14.sp,
                lineHeight = 20.sp,
                textAlign = TextAlign.Center,
            )
            if (primaryActionText != null || secondaryActionText != null) {
                Spacer(Modifier.height(20.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (primaryActionText != null && onPrimaryAction != null) {
                        Button(
                            onClick = onPrimaryAction,
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                            contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
                        ) {
                            Text(primaryActionText, fontWeight = FontWeight.Bold)
                        }
                    }
                    if (secondaryActionText != null && onSecondaryAction != null) {
                        OutlinedButton(
                            onClick = onSecondaryAction,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, c.glassThinBorder),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = c.text),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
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
    data: ScheduleData,
    slot: LessonSlot,
    isToday: Boolean,
    nowMinutes: Int,
    highlighted: Boolean = false,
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
    val highlightScale by animateFloatAsState(
        targetValue = if (highlighted) 1.02f else 1f,
        animationSpec = spring(dampingRatio = 0.45f, stiffness = 320f),
        label = "slotPulse",
    )

    Row(
        verticalAlignment = Alignment.Top,
        modifier = modifier
            .fillMaxWidth()
            .graphicsLayer {
                scaleX = highlightScale
                scaleY = highlightScale
            }
            .alpha(if (state == "done") 0.68f else 1f),
    ) {
        // Left Time Column with Live Fluid Academic Hour Progress
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.width(56.dp).padding(top = 8.dp),
        ) {
            Text(
                text = slot.start,
                color = if (state == "now") c.live else c.text,
                fontSize = 14.sp,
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
                                .height(if (hours.size == 2) 25.dp else 46.dp)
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
                    fontSize = 11.5.sp,
                )
            }
        }

        Spacer(Modifier.width(12.dp))

        // Cards Column
        Column(
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.weight(1f),
        ) {
            slot.items.forEach { item ->
                val tone = if (item.exam) LessonTone.EXAM else ScheduleEngine.typeTone(item.type)
                val toneColor = toneColorFor(tone)
                val notes = buildList {
                    if (item.variantCount > 1 && !item.from.isNullOrBlank()) {
                        add("с ${ScheduleEngine.formatShortDate(item.from)}")
                    }
                    ScheduleEngine.langLabel(data, item.lang)?.let { add(it) }
                    if (item.curriculum) add("по учебному плану")
                    if (item.custom) add("моя пара") else if (item.edited) add("изменено вами")
                }.joinToString(" · ")

                GlassCard(
                    cornerRadius = 24.dp,
                    tier = if (state == "done") GlassTier.THIN else GlassTier.FROSTED,
                    highlightBorder = item.edited || highlighted,
                    tintColor = if (state == "now") c.live else null,
                    borderColorOverride = if (state == "now") c.liveBorder else null,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 16.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.weight(1f),
                            ) {
                                if (state == "now") {
                                    LivePulseDot(color = c.live, size = 7.dp)
                                } else {
                                    Box(
                                        modifier = Modifier
                                            .size(8.dp)
                                            .clip(CircleShape)
                                            .background(toneColor),
                                    )
                                }
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = item.type ?: if (item.exam) "Зачёт" else "Пара",
                                    color = if (state == "now") c.live else toneColor,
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
                                    modifier = Modifier.size(38.dp),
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

                        Spacer(Modifier.height(7.dp))
                        Text(
                            text = item.subject.ifBlank { "Пара" },
                            color = c.text,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            lineHeight = 21.sp,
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomCalendarSheet(
    data: ScheduleData,
    groupName: String?,
    langCode: String?,
    overrides: List<PersonalOverride>,
    selectedIso: String,
    today: LocalDate,
    visibleMonth: YearMonth,
    calendarMarks: Map<String, CalendarDayMark>,
    onShiftMonth: (Long) -> Unit,
    onJumpMonthToday: () -> Unit,
    onSelectDate: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    var draftIso by remember(selectedIso) { mutableStateOf(selectedIso) }
    val todayIso = remember(today) { ScheduleEngine.toIso(today) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = Color.Transparent,
        contentColor = c.text,
        dragHandle = null,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
    ) {
        SheetGlassContainer {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 22.dp, vertical = 14.dp),
            ) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .width(38.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(c.borderStrong),
                )
                Spacer(Modifier.height(14.dp))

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
                            fontSize = 42.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                        Spacer(Modifier.width(14.dp))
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
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        SpatialHeroArt(
                            resId = R.drawable.art_orbit,
                            interactive = false,
                            animateFloat = false,
                            modifier = Modifier.size(48.dp).alpha(0.82f),
                        )
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(42.dp)
                                .bounceClick(pressedScale = 0.92f, onClick = onDismiss)
                                .liquidGlassSurface(shape = CircleShape, tier = GlassTier.THIN),
                        ) {
                            Icon(Icons.Rounded.Close, contentDescription = "Закрыть", tint = c.text, modifier = Modifier.size(18.dp))
                        }
                    }
                }

                Spacer(Modifier.height(12.dp))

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
                            onClick = { onShiftMonth(-1) },
                            colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = c.surfaceSoft),
                            modifier = Modifier.size(44.dp),
                        ) {
                            Icon(Icons.Rounded.ChevronLeft, contentDescription = "Предыдущий месяц", tint = c.text)
                        }
                        FilledTonalIconButton(
                            onClick = { onShiftMonth(1) },
                            colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = c.surfaceSoft),
                            modifier = Modifier.size(44.dp),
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

                val dotColor = c.accentStrong
                val dotSelectedColor = Color.White.copy(alpha = 0.90f)
                val examDotColor = c.gold

                // Lightweight 6-row grid using single-pass Canvas per cell for indicators
                AnimatedContent(
                    targetState = visibleMonth,
                    transitionSpec = {
                        val forward = targetState > initialState
                        val dir = if (forward) 1 else -1
                        (slideInHorizontally(tween(170, easing = FastOutSlowInEasing)) { dir * it / 4 } +
                            fadeIn(tween(150)))
                            .togetherWith(
                                slideOutHorizontally(tween(130, easing = FastOutSlowInEasing)) { -dir * it / 4 } +
                                    fadeOut(tween(110))
                            )
                    },
                    label = "calMonthSlide",
                ) { month ->
                    val firstDay = month.atDay(1)
                    val offset = firstDay.dayOfWeek.value - 1
                    val gridStart = firstDay.minusDays(offset.toLong())

                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (row in 0 until 6) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                for (col in 0 until 7) {
                                    val date = gridStart.plusDays((row * 7 + col).toLong())
                                    val iso = ScheduleEngine.toIso(date)
                                    val inMonth = date.monthValue == month.monthValue
                                    val isSelected = iso == draftIso
                                    val isToday = iso == todayIso
                                    val mark = calendarMarks[iso]
                                    val pairCount = (mark?.pairCount ?: 0).coerceAtMost(4)
                                    val hasExam = mark?.hasExam == true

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
                                                    isToday -> c.goldSoft
                                                    else -> Color.Transparent
                                                }
                                            )
                                            .border(
                                                width = if (isToday && !isSelected) 1.dp else 0.dp,
                                                color = if (isToday && !isSelected) c.goldBorder else Color.Transparent,
                                                shape = RoundedCornerShape(14.dp),
                                            )
                                            .alpha(if (inMonth || isSelected) 1f else 0.42f)
                                            .clickable {
                                                draftIso = iso
                                                if (!inMonth) {
                                                    val diff = if (date.isBefore(firstDay)) -1L else 1L
                                                    onShiftMonth(diff)
                                                }
                                            },
                                    ) {
                                        Text(
                                            text = date.dayOfMonth.toString(),
                                            color = when {
                                                isSelected -> Color.White
                                                isToday -> c.gold
                                                col >= 5 -> c.accentStrong
                                                else -> c.text
                                            },
                                            fontSize = 13.sp,
                                            fontWeight = if (isSelected || isToday) FontWeight.Bold else FontWeight.Medium,
                                        )
                                        if (pairCount > 0 || hasExam) {
                                            Spacer(Modifier.height(2.dp))
                                            Canvas(modifier = Modifier.fillMaxWidth().height(5.dp)) {
                                                val totalDots = pairCount + if (hasExam) 1 else 0
                                                val radius = 1.75.dp.toPx()
                                                val examRadius = 2.0.dp.toPx()
                                                val spacing = 2.dp.toPx()
                                                val totalW = pairCount * (radius * 2f) +
                                                    (if (hasExam) examRadius * 2f else 0f) +
                                                    (totalDots - 1).coerceAtLeast(0) * spacing
                                                var curX = (size.width - totalW) * 0.5f
                                                val cy = size.height * 0.5f
                                                val pairFill = if (isSelected) dotSelectedColor else dotColor
                                                for (dIdx in 0 until pairCount) {
                                                    drawCircle(
                                                        color = pairFill,
                                                        radius = radius,
                                                        center = Offset(curX + radius, cy),
                                                    )
                                                    curX += radius * 2f + spacing
                                                }
                                                if (hasExam) {
                                                    drawCircle(
                                                        color = if (isSelected) Color.White else examDotColor,
                                                        radius = examRadius,
                                                        center = Offset(curX + examRadius, cy),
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

                Spacer(Modifier.height(10.dp))
                // Legend (cal-legend)
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    repeat(3) {
                        Box(
                            modifier = Modifier
                                .padding(end = 3.dp)
                                .size(4.dp)
                                .clip(CircleShape)
                                .background(c.accentStrong),
                        )
                    }
                    Text(" число пар", color = c.muted, fontSize = 11.sp)
                    Spacer(Modifier.width(12.dp))
                    Box(
                        modifier = Modifier
                            .size(5.dp)
                            .clip(CircleShape)
                            .background(c.gold),
                    )
                    Spacer(Modifier.width(4.dp))
                    Text("зачёт или консультация", color = c.muted, fontSize = 11.sp)
                }

                Spacer(Modifier.height(12.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    OutlinedButton(
                        onClick = {
                            draftIso = todayIso
                            onJumpMonthToday()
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
    teacherLabel: String,
    days: List<TeacherDaySchedule>,
    loading: Boolean,
    today: LocalDate,
    nowMinutes: Int,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    val todayIso = remember(today) { ScheduleEngine.toIso(today) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = Color.Transparent,
        contentColor = c.text,
        dragHandle = null,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
    ) {
        SheetGlassContainer {
            Box(
                modifier = Modifier
                    .align(Alignment.CenterHorizontally)
                    .padding(top = 12.dp)
                    .width(38.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(c.borderStrong),
            )
            LazyColumn(
                contentPadding = PaddingValues(horizontal = 22.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 560.dp)
                    .navigationBarsPadding(),
            ) {
            item(key = "teacher_header") {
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
                Spacer(Modifier.height(4.dp))
            }

            if (loading) {
                item(key = "teacher_loading") {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 32.dp),
                    ) {
                        CircularProgressIndicator(color = c.accent, strokeWidth = 2.5.dp, modifier = Modifier.size(30.dp))
                    }
                }
            } else if (days.isEmpty()) {
                item(key = "teacher_empty") {
                    SpatialEmptyCard(
                        kind = SpatialKind.CHILL,
                        title = "Занятий на ближайшую неделю нет",
                        subtitle = "В стабильном расписании для преподавателя на эти 7 дней пары не найдены.",
                    )
                }
            } else {
                items(days, key = { it.iso }) { day ->
                    val d = ScheduleEngine.fromIso(day.iso)
                    val isToday = day.iso == todayIso
                    GlassCard(
                        cornerRadius = 20.dp,
                        highlightBorder = isToday,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = "${ScheduleEngine.relativeDayLabel(day.iso, today)} · ${ScheduleEngine.formatDateLong(d)}",
                                    color = if (isToday) c.accentStrong else c.text,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                if (isToday) TonePill("СЕГОДНЯ", c.live, c.liveSoft)
                            }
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
                                        modifier = Modifier.width(46.dp),
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = item.subject,
                                                color = c.text,
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                modifier = Modifier.weight(1f, fill = false),
                                            )
                                            if (live) {
                                                Spacer(Modifier.width(6.dp))
                                                LivePulseDot(color = c.live, size = 6.dp)
                                            }
                                        }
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
        }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LessonEditSheet(
    lesson: LessonItem?,
    isNewMode: Boolean,
    selectedIso: String,
    weekType: String?,
    onSave: (subject: String, start: String, end: String, type: String, room: String, teacher: String, scope: OverrideScope) -> Unit,
    onHide: (scope: OverrideScope) -> Unit,
    onReset: (ovId: String) -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    var subject by remember(lesson, isNewMode) { mutableStateOf(lesson?.subject ?: "") }
    var start by remember(lesson, isNewMode) { mutableStateOf(lesson?.start?.ifBlank { "09:00" } ?: "09:00") }
    var end by remember(lesson, isNewMode) { mutableStateOf(lesson?.end ?: "10:35") }
    var type by remember(lesson, isNewMode) { mutableStateOf(lesson?.type ?: "") }
    var room by remember(lesson, isNewMode) { mutableStateOf(lesson?.room ?: "") }
    var teacher by remember(lesson, isNewMode) { mutableStateOf(lesson?.teacher ?: "") }
    var scope by remember { mutableStateOf(OverrideScope.DATE) }
    var error by remember { mutableStateOf<String?>(null) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = Color.Transparent,
        contentColor = c.text,
        dragHandle = null,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
    ) {
        SheetGlassContainer {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .navigationBarsPadding()
                    .padding(horizontal = 22.dp, vertical = 14.dp),
            ) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .width(38.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(c.borderStrong),
                )
                Spacer(Modifier.height(12.dp))
            TonePill("ЛИЧНОЕ РАСПИСАНИЕ", c.accentStrong, c.accentSoft)
            Spacer(Modifier.height(8.dp))
            Text(
                text = if (isNewMode) "Новая пара" else "Изменить пару",
                color = c.text,
                fontSize = 20.sp,
                fontWeight = FontWeight.ExtraBold,
            )
            Text("Эти изменения видны только вам (${ScheduleEngine.formatShortDate(selectedIso)}).", color = c.muted, fontSize = 12.sp)
            Spacer(Modifier.height(14.dp))

            val fieldColors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = c.text,
                unfocusedTextColor = c.text,
                cursorColor = c.accentStrong,
                focusedBorderColor = c.accentStrong,
                unfocusedBorderColor = c.borderStrong,
                focusedLabelColor = c.accentStrong,
                unfocusedLabelColor = c.muted,
                focusedContainerColor = c.surfaceSoft,
                unfocusedContainerColor = c.surfaceSoft,
            )

            OutlinedTextField(
                value = subject,
                onValueChange = { subject = it; error = null },
                label = { Text("Предмет") },
                singleLine = true,
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedTextField(
                    value = start,
                    onValueChange = { start = it; error = null },
                    label = { Text("Начало (ЧЧ:ММ)") },
                    singleLine = true,
                    colors = fieldColors,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = end,
                    onValueChange = { end = it; error = null },
                    label = { Text("Конец (ЧЧ:ММ)") },
                    singleLine = true,
                    colors = fieldColors,
                    modifier = Modifier.weight(1f),
                )
            }
            Spacer(Modifier.height(10.dp))
            Text("Тип занятия", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(6.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                ScheduleEngine.OVERRIDE_TYPES.forEach { tOpt ->
                    val active = type == tOpt
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = if (active) c.accentSoft else c.surfaceSoft,
                        border = BorderStroke(1.dp, if (active) c.accentBorder else c.border),
                        modifier = Modifier.clip(RoundedCornerShape(12.dp)).bounceClick { type = tOpt },
                    ) {
                        Text(
                            text = tOpt.ifBlank { "Без типа" },
                            color = if (active) c.accentStrong else c.text,
                            fontSize = 12.sp,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedTextField(
                    value = room,
                    onValueChange = { room = it },
                    label = { Text("Аудитория") },
                    singleLine = true,
                    colors = fieldColors,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = teacher,
                    onValueChange = { teacher = it },
                    label = { Text("Преподаватель") },
                    singleLine = true,
                    colors = fieldColors,
                    modifier = Modifier.weight(1.4f),
                )
            }
            Spacer(Modifier.height(12.dp))
            Text("Область действия", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(6.dp))
            val radioColors = RadioButtonDefaults.colors(
                selectedColor = c.accentStrong,
                unselectedColor = c.muted,
            )
            OverrideScope.entries.forEach { sc ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { scope = sc }
                        .padding(vertical = 5.dp),
                ) {
                    RadioButton(selected = scope == sc, colors = radioColors, onClick = { scope = sc })
                    Text(
                        text = ScheduleEngine.overrideScopeLabel(sc, selectedIso, weekType),
                        color = c.text,
                        fontSize = 13.sp,
                    )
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
                if (!lesson.custom && lesson.edited && !lesson.ovId.isNullOrBlank()) {
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = { onReset(lesson.ovId) },
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, c.goldBorder),
                        modifier = Modifier.fillMaxWidth().height(44.dp),
                    ) {
                        Text("Вернуть исходное", color = c.gold, fontWeight = FontWeight.SemiBold)
                    }
                }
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
    var armedClear by remember { mutableStateOf(false) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = Color.Transparent,
        contentColor = c.text,
        dragHandle = null,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
    ) {
        SheetGlassContainer {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 22.dp, vertical = 14.dp),
            ) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .width(38.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(c.borderStrong),
                )
                Spacer(Modifier.height(12.dp))
            TonePill("ВАШИ ИЗМЕНЕНИЯ", c.accentStrong, c.accentSoft)
            Spacer(Modifier.height(8.dp))
            Text("Мои правки расписания", color = c.text, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
            Text("Эти изменения видны только вам и не затрагивают расписание других.", color = c.muted, fontSize = 12.sp)
            Spacer(Modifier.height(12.dp))
            if (items.isEmpty()) {
                Text("Пока нет личных правок для этой группы.", color = c.muted, fontSize = 14.sp)
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth().heightIn(max = 360.dp),
                ) {
                    items(items, key = { it.id }) { item ->
                        GlassCard(cornerRadius = 16.dp, modifier = Modifier.fillMaxWidth()) {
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
                                    Text("$kindText · ${ScheduleEngine.overrideScopeText(item)}", color = c.muted, fontSize = 12.sp)
                                }
                                IconButton(onClick = { onDelete(item.id) }) {
                                    Icon(Icons.Rounded.DeleteOutline, contentDescription = "Удалить", tint = c.exam)
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = {
                        if (!armedClear) {
                            armedClear = true
                        } else {
                            armedClear = false
                            onClearAll()
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, if (armedClear) c.exam else c.borderStrong),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = if (armedClear) "Нажмите ещё раз для сброса" else "Сбросить все правки (${items.size})",
                        color = c.exam,
                        fontWeight = if (armedClear) FontWeight.Bold else FontWeight.SemiBold,
                    )
                }
            }
            Spacer(Modifier.height(14.dp))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeShortcutSheet(
    groupName: String?,
    onPinShortcut: () -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    val steps = listOf(
        "1" to "Нажмите кнопку «Добавить ярлык» ниже — Android создаст системную иконку UNIC.",
        "2" to "Подтвердите добавление на главный экран телефона.",
        "3" to "Иконка будет открывать ваше расписание БТЭУ ПК в один тап.",
    )
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = Color.Transparent,
        contentColor = c.text,
        dragHandle = null,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
    ) {
        SheetGlassContainer {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 22.dp, vertical = 16.dp),
            ) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .width(38.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(c.borderStrong),
                )
                Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                SpatialHeroArt(
                    resId = R.drawable.art_ribbon,
                    interactive = true,
                    modifier = Modifier.size(64.dp),
                )
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    TonePill("ГЛАВНЫЙ ЭКРАН", c.accentStrong, c.accentSoft)
                    Spacer(Modifier.height(6.dp))
                    Text("Ярлык расписания", color = c.text, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
            Spacer(Modifier.height(12.dp))
            steps.forEach { (num, text) ->
                Row(
                    verticalAlignment = Alignment.Top,
                    modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(24.dp)
                            .clip(CircleShape)
                            .background(c.accentSoft)
                            .border(1.dp, c.accentBorder, CircleShape),
                    ) {
                        Text(num, color = c.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    }
                    Spacer(Modifier.width(10.dp))
                    Text(text, color = c.muted, fontSize = 13.sp, lineHeight = 18.sp, modifier = Modifier.weight(1f))
                }
            }
            Spacer(Modifier.height(14.dp))
            Button(
                onClick = {
                    onPinShortcut()
                    onDismiss()
                },
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                modifier = Modifier.fillMaxWidth().height(48.dp),
            ) {
                Icon(Icons.Rounded.AddToHomeScreen, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                    text = groupName?.let { "Добавить ярлык для $it" } ?: "Добавить ярлык UNIC",
                    fontWeight = FontWeight.Bold,
                )
            }
            Spacer(Modifier.height(10.dp))
            }
        }
    }
}
