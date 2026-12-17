package by.bteu.unic.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.ui.components.ScreenHeroStage
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.GlassTier
import by.bteu.unic.ui.motion.bounceClick
import by.bteu.unic.ui.motion.liquidGlassSurface
import by.bteu.unic.ui.theme.LocalUnicColors
import kotlinx.coroutines.launch

@Composable
fun FeedbackScreen(
    groupName: String?,
    onBack: () -> Unit,
    onSubmit: suspend (topic: String, text: String, contact: String?) -> Result<Unit>,
) {
    val c = LocalUnicColors.current
    val scope = rememberCoroutineScope()

    var topic by remember { mutableStateOf(ScheduleEngine.FEEDBACK_TOPICS.first().first) }
    var text by remember { mutableStateOf("") }
    var wantReply by remember { mutableStateOf(false) }
    var contact by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var sentOk by remember { mutableStateOf(false) }
    var errorText by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        item(key = "fb_hero") {
            ScreenHeroStage(
                kicker = null,
                title = "Обратная связь",
                subtitle = "Сообщите об ошибке в расписании или предложите улучшение",
                artRes = R.drawable.art_orbit,
                onBack = onBack,
            )
        }

        item(key = "fb_body") {
            if (sentOk) {
                GlassCard(cornerRadius = 24.dp, tier = GlassTier.CLEAR, highlightBorder = true, modifier = Modifier.fillMaxWidth()) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.fillMaxWidth().padding(24.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CheckCircle,
                            contentDescription = null,
                            tint = c.live,
                            modifier = Modifier.size(48.dp),
                        )
                        Spacer(Modifier.height(12.dp))
                        Text("Сообщение отправлено", color = c.text, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Спасибо! Мы получили ваш отзыв${groupName?.let { " для группы $it" } ?: ""}.",
                            color = c.muted,
                            fontSize = 13.sp,
                        )
                        Spacer(Modifier.height(16.dp))
                        Button(
                            onClick = onBack,
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                        ) {
                            Text("Вернуться к настройкам", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            } else {
                GlassCard(cornerRadius = 26.dp, tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(20.dp)) {
                        Text("Тема обращения", color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(10.dp))

                        @OptIn(ExperimentalLayoutApi::class)
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            ScheduleEngine.FEEDBACK_TOPICS.forEach { (id, label) ->
                                val selected = id == topic
                                val chipShape = RoundedCornerShape(14.dp)
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .heightIn(min = 42.dp)
                                        .bounceClick { topic = id }
                                        .liquidGlassSurface(
                                            shape = chipShape,
                                            tier = GlassTier.THIN,
                                            tintColor = if (selected) c.accent else null,
                                            borderColorOverride = if (selected) c.accentBorder else null,
                                        ),
                                ) {
                                    Text(
                                        text = label,
                                        color = if (selected) c.accentStrong else c.text,
                                        fontSize = 12.sp,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(16.dp))

                        Row(
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Сообщение", color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text("${text.length} / 2000", color = c.muted, fontSize = 12.sp)
                        }
                        Spacer(Modifier.height(8.dp))

                        OutlinedTextField(
                            value = text,
                            onValueChange = { if (it.length <= 2000) { text = it; errorText = null } },
                            placeholder = { Text("Опишите подробнее…", color = c.muted) },
                            minLines = 4,
                            maxLines = 8,
                            shape = RoundedCornerShape(16.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = c.surfaceSoft,
                                unfocusedContainerColor = c.surfaceSoft,
                                focusedBorderColor = c.accentStrong,
                                unfocusedBorderColor = c.borderStrong,
                                focusedTextColor = c.text,
                                unfocusedTextColor = c.text,
                                cursorColor = c.accentStrong,
                            ),
                            modifier = Modifier.fillMaxWidth(),
                        )

                        Spacer(Modifier.height(14.dp))

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                                Text("Оставить контакт для ответа", color = c.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                                Text("Если выключено — сообщение придёт анонимно", color = c.muted, fontSize = 12.sp)
                            }
                            Switch(checked = wantReply, onCheckedChange = { wantReply = it })
                        }

                        AnimatedVisibility(visible = wantReply) {
                            Column(modifier = Modifier.padding(top = 10.dp)) {
                                OutlinedTextField(
                                    value = contact,
                                    onValueChange = { contact = it },
                                    label = { Text("Telegram @username или email") },
                                    singleLine = true,
                                    shape = RoundedCornerShape(16.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedContainerColor = c.surfaceSoft,
                                        unfocusedContainerColor = c.surfaceSoft,
                                        focusedBorderColor = c.accentStrong,
                                        unfocusedBorderColor = c.borderStrong,
                                        focusedTextColor = c.text,
                                        unfocusedTextColor = c.text,
                                        cursorColor = c.accentStrong,
                                    ),
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                        }

                        if (errorText != null) {
                            Spacer(Modifier.height(10.dp))
                            Text(errorText!!, color = c.exam, fontSize = 13.sp)
                        }

                        Spacer(Modifier.height(18.dp))

                        val btnShape = RoundedCornerShape(20.dp)
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(54.dp)
                                .bounceClick(enabled = !sending, pressedScale = 0.97f) {
                                    val clean = text.trim()
                                    if (clean.length < 5) {
                                        errorText = "Напишите хотя бы 5 символов"
                                        return@bounceClick
                                    }
                                    sending = true
                                    errorText = null
                                    scope.launch {
                                        val res = onSubmit(topic, clean, if (wantReply) contact.trim().ifBlank { null } else null)
                                        sending = false
                                        res.onSuccess {
                                            sentOk = true
                                        }.onFailure { err ->
                                            errorText = "Не удалось отправить: ${err.message ?: "проверьте подключение к интернету"}"
                                        }
                                    }
                                }
                                .clip(btnShape)
                                .background(Brush.horizontalGradient(listOf(c.accent, c.deep)))
                                .border(1.dp, Brush.verticalGradient(listOf(c.specularTop, c.accentBorder)), btnShape),
                        ) {
                            if (sending) {
                                CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                            } else {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Rounded.Send, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("Отправить отзыв", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
