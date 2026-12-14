package by.bteu.unic.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Coffee
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.CallSlot
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.ScreenHeroStage
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.theme.LocalUnicColors

private val FALLBACK_CALLS = listOf(
    CallSlot(1, "08:30", "10:05", ""),
    CallSlot(2, "10:15", "11:50", "Большой перерыв · 30 мин"),
    CallSlot(3, "12:20", "13:55", ""),
    CallSlot(4, "14:05", "15:40", ""),
    CallSlot(5, "15:50", "17:25", ""),
    CallSlot(6, "17:35", "19:10", ""),
    CallSlot(7, "19:20", "20:55", ""),
)

@Composable
fun CallsScreen(
    state: UnicUiState,
    onBack: () -> Unit,
    onDiscoverEighthPair: () -> Unit,
) {
    val c = LocalUnicColors.current
    val scroll = rememberScrollState()
    val calls = remember(state.data.calls) { state.data.calls.ifEmpty { FALLBACK_CALLS } }
    val segments = remember(calls) { ScheduleEngine.dayTimeline(calls) }
    val tNow = remember(segments, state.now) { ScheduleEngine.timelineNow(segments, state.now) }
    val liveStatus = remember(tNow) { ScheduleEngine.timelineStatus(tNow) }
    val nowMinutes = state.now.hour * 60 + state.now.minute

    var seventhTaps by remember { mutableIntStateOf(0) }
    var lastSeventhTapAt by remember { mutableLongStateOf(0L) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scroll)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        ScreenHeroStage(
            kicker = null,
            title = "Звонки и пары",
            subtitle = "Академические часы 45 мин, перемены и расписание звонков",
            artRes = R.drawable.art_calls,
            onBack = onBack,
        )

        Spacer(Modifier.height(14.dp))

        // Live Day Progress Card
        GlassCard(
            cornerRadius = 22.dp,
            highlightBorder = tNow.current != null,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    TonePill(
                        text = if (tNow.current != null) "СЕЙЧАС ИДЁТ" else "СТАТУС ДНЯ",
                        toneColor = if (tNow.current != null) c.live else c.accentStrong,
                        softColor = if (tNow.current != null) c.liveSoft else c.accentSoft,
                    )
                    Text(
                        text = "%02d:%02d".format(state.now.hour, state.now.minute),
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
                val animProgress by animateFloatAsState(
                    targetValue = tNow.progress,
                    animationSpec = spring(dampingRatio = 0.8f),
                    label = "callsProgress",
                )
                LinearProgressIndicator(
                    progress = { animProgress },
                    color = if (tNow.current != null) c.live else c.accent,
                    trackColor = c.borderStrong,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(999.dp)),
                )
            }
        }

        Spacer(Modifier.height(14.dp))

        calls.forEach { call ->
            val from = ScheduleEngine.minutesOf(call.start)
            val to = ScheduleEngine.minutesOf(call.end)
            val isLive = nowMinutes in from until to
            val isDone = nowMinutes >= to
            val hours = remember(call) { ScheduleEngine.pairHours(call.start, call.end) }

            GlassCard(
                cornerRadius = 22.dp,
                highlightBorder = isLive,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp)
                    .then(
                        if (call.pair == 7) {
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
                    ),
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

                        if (isLive) {
                            TonePill("ИДЁТ", c.live, c.liveSoft)
                        }
                    }

                    if (hours.size == 2) {
                        Spacer(Modifier.height(10.dp))
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = c.surfaceSoft,
                                border = BorderStroke(1.dp, c.border),
                                modifier = Modifier.weight(1f),
                            ) {
                                Text(
                                    text = "1-й час · ${hours[0].start}–${hours[0].end}",
                                    color = c.muted,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Medium,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                                )
                            }
                            Text("5м", color = c.gold, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = c.surfaceSoft,
                                border = BorderStroke(1.dp, c.border),
                                modifier = Modifier.weight(1f),
                            ) {
                                Text(
                                    text = "2-й час · ${hours[1].start}–${hours[1].end}",
                                    color = c.muted,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Medium,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                                )
                            }
                        }
                    }

                    if (call.`break`.isNotBlank()) {
                        Spacer(Modifier.height(10.dp))
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = c.goldSoft,
                            border = BorderStroke(1.dp, c.goldBorder),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center,
                                modifier = Modifier.padding(vertical = 6.dp, horizontal = 10.dp),
                            ) {
                                androidx.compose.material3.Icon(
                                    imageVector = Icons.Rounded.Coffee,
                                    contentDescription = null,
                                    tint = c.gold,
                                    modifier = Modifier.size(15.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = call.`break`,
                                    color = c.gold,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(20.dp))
    }
}
