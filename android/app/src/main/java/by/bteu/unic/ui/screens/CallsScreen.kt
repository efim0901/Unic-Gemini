package by.bteu.unic.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Coffee
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.CallSlot
import by.bteu.unic.model.DesignMode
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import by.bteu.unic.ui.ClockState
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.ScreenHeroStage
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.GlassTier
import by.bteu.unic.ui.motion.LivePulseDot
import by.bteu.unic.ui.motion.ShimmerProgressBar
import by.bteu.unic.ui.motion.liquidGlassSurface
import by.bteu.unic.ui.theme.LocalUnicColors
import kotlinx.coroutines.flow.StateFlow
import kotlin.math.max

private val FALLBACK_CALLS = listOf(
    CallSlot(1, "09:00", "10:35", "15 мин"),
    CallSlot(2, "10:50", "12:25", "30 мин"),
    CallSlot(3, "12:55", "14:30", "10 мин"),
    CallSlot(4, "14:40", "16:15", "10 мин"),
    CallSlot(5, "16:25", "18:00", "30 мин"),
    CallSlot(6, "18:30", "20:05", "10 мин"),
    CallSlot(7, "20:15", "21:50", "—"),
)

@Composable
fun CallsScreen(
    state: UnicUiState,
    clockFlow: StateFlow<ClockState>,
    onBack: () -> Unit,
    onDiscoverEighthPair: () -> Unit,
) {
    val clock by clockFlow.collectAsStateWithLifecycle()
    val now = clock.now
    val c = LocalUnicColors.current
    val calls = remember(state.data.calls) { state.data.calls.ifEmpty { FALLBACK_CALLS } }
    val segments = remember(calls) { ScheduleEngine.dayTimeline(calls) }
    val tNow = remember(segments, now) { ScheduleEngine.timelineNow(segments, now) }
    val liveStatus = remember(tNow) { ScheduleEngine.timelineStatus(tNow) }
    val nowMinutes = now.hour * 60 + now.minute
    val isClassic = state.prefs.designMode == DesignMode.CLASSIC

    var seventhTaps by remember { mutableIntStateOf(0) }
    var lastSeventhTapAt by remember { mutableLongStateOf(0L) }

    LazyColumn(
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        item(key = "calls_hero") {
            ScreenHeroStage(
                kicker = null,
                title = "Звонки и пары",
                subtitle = "Академические часы 45 мин, перемены и расписание звонков",
                artRes = R.drawable.art_calls,
                onBack = onBack,
            )
        }

        // Live Day Progress Overview Card
        item(key = "calls_live_overview") {
            GlassCard(
                cornerRadius = 26.dp,
                tier = GlassTier.CLEAR,
                tintColor = if (tNow.current != null) c.live else c.accent,
                borderColorOverride = if (tNow.current != null) c.liveBorder else null,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (tNow.current != null) {
                                LivePulseDot(color = c.live, size = 7.dp)
                                Spacer(Modifier.width(6.dp))
                            }
                            TonePill(
                                text = if (tNow.current != null) "СЕЙЧАС ИДЁТ" else "СТАТУС ДНЯ",
                                toneColor = if (tNow.current != null) c.live else c.accentStrong,
                                softColor = if (tNow.current != null) c.liveSoft else c.accentSoft,
                            )
                        }
                        Text(
                            text = "%02d:%02d".format(now.hour, now.minute),
                            color = c.text,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                    }

                    Spacer(Modifier.height(10.dp))

                    Text(
                        text = liveStatus ?: when {
                            tNow.beforeStart -> "Первая пара начнётся в ${calls.first().start}"
                            else -> "Учебный день завершён"
                        },
                        color = c.text,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                    )

                    Spacer(Modifier.height(10.dp))
                    ShimmerProgressBar(
                        progress = tNow.progress,
                        fillColor = if (tNow.current != null) c.live else c.accent,
                        trackColor = c.borderStrong,
                        height = 6.dp,
                        shimmer = tNow.current != null,
                    )
                }
            }
        }

        itemsIndexed(calls, key = { _, call -> "call_${call.pair}" }) { idx, call ->
            val from = ScheduleEngine.minutesOf(call.start)
            val to = ScheduleEngine.minutesOf(call.end)
            val isLive = nowMinutes in from until to
            val isDone = nowMinutes >= to
            val hours = remember(call) { ScheduleEngine.pairHours(call.start, call.end) }

            val tapModifier = if (call.pair == 7) {
                Modifier.clickable {
                    val nowMs = System.currentTimeMillis()
                    seventhTaps = if (nowMs - lastSeventhTapAt < 1800L) seventhTaps + 1 else 1
                    lastSeventhTapAt = nowMs
                    if (seventhTaps >= 7) {
                        seventhTaps = 0
                        onDiscoverEighthPair()
                    }
                }
            } else Modifier

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (isClassic) {
                    GlassCard(
                        cornerRadius = 20.dp,
                        tier = GlassTier.FROSTED,
                        highlightBorder = isLive,
                        modifier = Modifier
                            .fillMaxWidth()
                            .alpha(if (isDone) 0.65f else 1f)
                            .then(tapModifier),
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .size(34.dp)
                                            .clip(CircleShape)
                                            .background(if (isLive) c.live else if (isDone) c.surfaceSoft else c.accentSoft)
                                            .border(1.dp, if (isLive) c.liveBorder else c.border, CircleShape),
                                    ) {
                                        Text(
                                            text = call.pair.toString(),
                                            color = if (isLive) Color.White else if (isDone) c.muted else c.accentStrong,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.ExtraBold,
                                        )
                                    }
                                    Column {
                                        Text("${call.pair}-я пара", color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                        Text("${call.start} — ${call.end}", color = if (isLive) c.live else c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                                if (isLive) TonePill("ИДЁТ", c.live, c.liveSoft)
                            }
                        }
                    }
                } else {
                    // V2 Rail Timeline Card (.calls-rail)
                    Row(
                        verticalAlignment = Alignment.Top,
                        modifier = Modifier
                            .fillMaxWidth()
                            .alpha(if (isDone) 0.64f else 1f)
                            .then(tapModifier),
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.width(50.dp).padding(top = 6.dp),
                        ) {
                            Text(
                                text = call.start,
                                color = if (isLive) c.live else c.text,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Spacer(Modifier.height(6.dp))
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(if (isLive) c.live else if (isDone) c.surfaceSoft else c.accentSoft)
                                    .border(1.dp, if (isLive) c.liveBorder else c.border, CircleShape),
                            ) {
                                Text(
                                    text = call.pair.toString(),
                                    color = if (isLive) Color.White else if (isDone) c.muted else c.accentStrong,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                )
                            }
                            Spacer(Modifier.height(6.dp))
                            Text(call.end, color = c.muted, fontSize = 11.sp)
                        }

                        Spacer(Modifier.width(10.dp))

                        GlassCard(
                            cornerRadius = 24.dp,
                            tier = GlassTier.FROSTED,
                            tintColor = if (isLive) c.live else null,
                            borderColorOverride = if (isLive) c.liveBorder else null,
                            modifier = Modifier.weight(1f),
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text("${call.pair}-я пара", color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                    if (isLive) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            LivePulseDot(color = c.live, size = 6.dp)
                                            Spacer(Modifier.width(4.dp))
                                            Text("ИДЁТ", color = c.live, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                                        }
                                    } else {
                                        Text("${call.start} – ${call.end}", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                }

                                if (hours.size == 2) {
                                    Spacer(Modifier.height(10.dp))
                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        hours.forEachIndexed { hIdx, h ->
                                            val hFill = when {
                                                nowMinutes >= h.toMinutes -> 1f
                                                nowMinutes >= h.fromMinutes -> ((nowMinutes - h.fromMinutes).toFloat() / max(1, h.toMinutes - h.fromMinutes)).coerceIn(0f, 1f)
                                                else -> 0f
                                            }
                                            val hLive = nowMinutes in h.fromMinutes until h.toMinutes

                                            Column(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .liquidGlassSurface(
                                                        shape = RoundedCornerShape(14.dp),
                                                        tier = GlassTier.THIN,
                                                        tintColor = if (hLive) c.live else null,
                                                        borderColorOverride = if (hLive) c.liveBorder else null,
                                                    )
                                                    .padding(horizontal = 9.dp, vertical = 8.dp),
                                            ) {
                                                Text(
                                                    text = "${h.n}-й час · ${h.start}–${h.end}",
                                                    color = if (hLive) c.live else c.muted,
                                                    fontSize = 11.sp,
                                                    fontWeight = if (hLive) FontWeight.Bold else FontWeight.Medium,
                                                )
                                                Spacer(Modifier.height(5.dp))
                                                ShimmerProgressBar(
                                                    progress = hFill,
                                                    fillColor = if (hLive) c.live else c.accentStrong,
                                                    trackColor = c.border,
                                                    height = 4.dp,
                                                    shimmer = hLive,
                                                )
                                            }

                                            if (hIdx == 0) {
                                                Text("5м", color = c.gold, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Break divider between calls
                val nextCall = calls.getOrNull(idx + 1)
                if (nextCall != null) {
                    val gapMin = ScheduleEngine.minutesOf(nextCall.start) - to
                    if (gapMin > 0) {
                        val isBig = gapMin >= 25
                        val cleanBreak = call.`break`.trim().takeIf { it.isNotEmpty() && it != "—" && it != "-" }
                        val breakText = when {
                            isBig -> "Большой перерыв · ${ScheduleEngine.formatMinutes(gapMin)}"
                            cleanBreak != null -> "Перерыв $cleanBreak"
                            else -> "Перерыв ${ScheduleEngine.formatMinutes(gapMin)}"
                        }
                        Box(
                            modifier = Modifier
                                .padding(start = if (isClassic) 0.dp else 60.dp)
                                .fillMaxWidth()
                                .liquidGlassSurface(
                                    shape = RoundedCornerShape(999.dp),
                                    tier = GlassTier.THIN,
                                    tintColor = if (isBig) c.gold else null,
                                    borderColorOverride = if (isBig) c.goldBorder else null,
                                ),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center,
                                modifier = Modifier.fillMaxWidth().padding(vertical = 7.dp, horizontal = 12.dp),
                            ) {
                                if (isBig) {
                                    Icon(
                                        imageVector = Icons.Rounded.Coffee,
                                        contentDescription = null,
                                        tint = c.gold,
                                        modifier = Modifier.size(14.dp),
                                    )
                                    Spacer(Modifier.width(6.dp))
                                }
                                Text(
                                    text = "$breakText · ${call.end} – ${nextCall.start}",
                                    color = if (isBig) c.gold else c.muted,
                                    fontSize = 11.sp,
                                    fontWeight = if (isBig) FontWeight.Bold else FontWeight.Medium,
                                )
                            }
                        }
                    }
                }
            }
        }

        item(key = "calls_footer") {
            Text(
                text = "Окончание занятий в ${calls.last().end}",
                color = c.muted,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier
                    .padding(start = if (isClassic) 0.dp else 60.dp, bottom = 14.dp),
            )
        }
    }
}
