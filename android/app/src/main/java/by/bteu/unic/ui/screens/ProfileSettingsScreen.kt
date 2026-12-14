package by.bteu.unic.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.ScreenHeroStage
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.GlassSegmentedControl
import by.bteu.unic.ui.theme.LocalUnicColors
import by.bteu.unic.ui.theme.colorToHex
import by.bteu.unic.ui.theme.paletteSwatchColors
import by.bteu.unic.ui.theme.parseHexColor

@Composable
fun ProfileSettingsScreen(
    state: UnicUiState,
    onOpenPicker: () -> Unit,
    onSetLanguage: (String) -> Unit,
    onOpenOverridesList: () -> Unit,
    onSetDesignMode: (DesignMode) -> Unit,
    onSetAppearance: (AppearanceMode) -> Unit,
    onSetPalette: (ThemePaletteId) -> Unit,
    onOpenCustomPalette: () -> Unit,
    onResetTheme: () -> Unit,
    onSetHolidayMode: (HolidayMode) -> Unit,
    onOpenWeek: () -> Unit,
    onOpenCalls: () -> Unit,
    onOpenFeedback: () -> Unit,
    onDiscoverProfileStar: () -> Unit,
) {
    val c = LocalUnicColors.current
    val context = LocalContext.current
    val scroll = rememberScrollState()
    val groupName = state.prefs.groupName
    val faculty = state.data.faculties.firstOrNull { groupName in it.groups }
    val langs = remember(state.data, groupName) { ScheduleEngine.languagesOf(state.data, groupName) }
    val groupOverridesCount = remember(state.prefs.overrides, groupName) {
        state.prefs.overrides.count { it.group == groupName }
    }

    var showLangDialog by remember { mutableStateOf(false) }
    var expandedFaq by remember { mutableStateOf<Int?>(null) }
    var titleTaps by remember { mutableIntStateOf(0) }
    var lastTapMs by remember { mutableLongStateOf(0L) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scroll)
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .padding(bottom = 96.dp),
    ) {
        ScreenHeroStage(
            kicker = "ПРОФИЛЬ И НАСТРОЙКИ",
            title = groupName ?: "Профиль",
            subtitle = faculty?.name ?: "Выберите учебную группу",
            artRes = R.drawable.art_ribbon,
            onTitleTap = {
                val now = System.currentTimeMillis()
                titleTaps = if (now - lastTapMs < 1800L) titleTaps + 1 else 1
                lastTapMs = now
                if (titleTaps >= 5) {
                    titleTaps = 0
                    onDiscoverProfileStar()
                }
            },
        )

        Spacer(Modifier.height(14.dp))

        // Group, Language & Personal Overrides
        GlassCard(cornerRadius = 24.dp, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(6.dp)) {
                SettingsRow(
                    icon = Icons.Rounded.Groups,
                    title = "Группа",
                    value = groupName ?: "Не выбрана",
                    onClick = onOpenPicker,
                )
                if (langs.isNotEmpty()) {
                    HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                    val langLabel = langs.firstOrNull { it.first == state.prefs.langCode }?.second ?: langs.first().second
                    SettingsRow(
                        icon = Icons.Rounded.Translate,
                        title = "Языковой поток",
                        value = langLabel,
                        onClick = { showLangDialog = true },
                    )
                }
                HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                SettingsRow(
                    icon = Icons.Rounded.EditCalendar,
                    title = "Мои правки расписания",
                    value = if (groupOverridesCount > 0) "$groupOverridesCount" else "Нет",
                    onClick = onOpenOverridesList,
                )
            }
        }

        Spacer(Modifier.height(14.dp))

        // Quick Tools: Week & Calls
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            GlassCard(cornerRadius = 22.dp, onClick = onOpenWeek, modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(16.dp),
                ) {
                    Icon(Icons.Rounded.DateRange, contentDescription = null, tint = c.accentStrong, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text("Неделя", color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text("Сетка 6 дней", color = c.muted, fontSize = 12.sp)
                    }
                }
            }
            GlassCard(cornerRadius = 22.dp, onClick = onOpenCalls, modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(16.dp),
                ) {
                    Icon(Icons.Rounded.NotificationsActive, contentDescription = null, tint = c.gold, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text("Звонки", color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text("1–7 пары", color = c.muted, fontSize = 12.sp)
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // Design & Appearance
        GlassCard(cornerRadius = 24.dp, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Оформление и дизайн", color = c.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(12.dp))

                Text("Вид расписания", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    DesignMode.entries.forEach { dm ->
                        val active = dm == state.prefs.designMode
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (active) c.accentSoft else c.surfaceSoft)
                                .border(1.dp, if (active) c.accentBorder else c.border, RoundedCornerShape(16.dp))
                                .clickable { onSetDesignMode(dm) }
                                .padding(12.dp),
                        ) {
                            Text(dm.title, color = if (active) c.accentStrong else c.text, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(2.dp))
                            Text(dm.subtitle, color = c.muted, fontSize = 11.sp, lineHeight = 14.sp)
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))
                Text("Тема", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(6.dp))
                GlassSegmentedControl(
                    options = AppearanceMode.entries.map { it.label },
                    selectedIndex = AppearanceMode.entries.indexOf(state.prefs.appearanceMode),
                    onSelect = { idx -> onSetAppearance(AppearanceMode.entries[idx]) },
                    modifier = Modifier.fillMaxWidth(),
                )

                Spacer(Modifier.height(14.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Палитра", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Text(
                        text = "Сбросить тему",
                        color = c.accentStrong,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable(onClick = onResetTheme)
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
                Spacer(Modifier.height(8.dp))

                val curatedPalettes = ThemePaletteId.entries.filter { it != ThemePaletteId.CUSTOM }
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    curatedPalettes.chunked(2).forEach { pair ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            pair.forEach { pal ->
                                val active = state.prefs.paletteId == pal
                                val (c1, c2, c3) = paletteSwatchColors(pal, c.isLight)
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(if (active) c.accentSoft else c.surfaceSoft)
                                        .border(1.dp, if (active) c.accentBorder else c.border, RoundedCornerShape(16.dp))
                                        .clickable { onSetPalette(pal) }
                                        .padding(12.dp),
                                ) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Box(Modifier.size(12.dp).clip(CircleShape).background(c1))
                                        Box(Modifier.size(12.dp).clip(CircleShape).background(c2))
                                        Box(Modifier.size(12.dp).clip(CircleShape).background(c3))
                                    }
                                    Spacer(Modifier.height(8.dp))
                                    Text(pal.label, color = if (active) c.accentStrong else c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                    Text(pal.subtitle, color = c.muted, fontSize = 11.sp)
                                }
                            }
                        }
                    }

                    // Custom palette button
                    val customActive = state.prefs.paletteId == ThemePaletteId.CUSTOM
                    Surface(
                        onClick = onOpenCustomPalette,
                        shape = RoundedCornerShape(16.dp),
                        color = if (customActive) c.accentSoft else c.surfaceSoft,
                        border = BorderStroke(1.dp, if (customActive) c.accentBorder else c.border),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                Icon(Icons.Rounded.Palette, contentDescription = null, tint = c.accentStrong, modifier = Modifier.size(20.dp))
                                Column {
                                    Text("Своя палитра", color = c.text, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                                    Text("Настроить свои 5 цветов HEX", color = c.muted, fontSize = 11.sp)
                                }
                            }
                            Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = c.muted)
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))
                Text("Сезонное оформление", color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    HolidayMode.entries.forEach { hm ->
                        val active = hm == state.prefs.holidayMode
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (active) c.accentSoft else c.surfaceSoft)
                                .border(1.dp, if (active) c.accentBorder else c.border, RoundedCornerShape(16.dp))
                                .clickable { onSetHolidayMode(hm) }
                                .padding(12.dp),
                        ) {
                            Text(hm.title, color = if (active) c.accentStrong else c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Text(hm.subtitle, color = c.muted, fontSize = 11.sp, lineHeight = 14.sp)
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // Useful BTEU Links
        GlassCard(cornerRadius = 24.dp, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(6.dp)) {
                SettingsRow(
                    icon = Icons.Rounded.Public,
                    title = "Расписание на bteu.by",
                    value = "Сайт",
                    onClick = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://bteu.by/studentam/raspisanie-zanyatij/")))
                        }
                    },
                )
                HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                SettingsRow(
                    icon = Icons.Rounded.School,
                    title = "Официальный сайт БТЭУ ПК",
                    value = "bteu.by",
                    onClick = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://bteu.by/")))
                        }
                    },
                )
            }
        }

        Spacer(Modifier.height(14.dp))

        // FAQ Accordion
        GlassCard(cornerRadius = 24.dp, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Частые вопросы", color = c.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(10.dp))
                ScheduleEngine.FAQ_ITEMS.forEachIndexed { idx, (q, a) ->
                    val open = expandedFaq == idx
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { expandedFaq = if (open) null else idx }
                            .padding(vertical = 8.dp),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(q, color = c.text, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                            Icon(
                                imageVector = Icons.Rounded.KeyboardArrowDown,
                                contentDescription = null,
                                tint = c.muted,
                                modifier = Modifier.rotate(if (open) 180f else 0f),
                            )
                        }
                        AnimatedVisibility(
                            visible = open,
                            enter = expandVertically(spring(dampingRatio = 0.8f)) + fadeIn(),
                            exit = shrinkVertically() + fadeOut(),
                        ) {
                            Text(
                                text = a,
                                color = c.muted,
                                fontSize = 12.sp,
                                lineHeight = 17.sp,
                                modifier = Modifier.padding(top = 6.dp),
                            )
                        }
                    }
                    if (idx < ScheduleEngine.FAQ_ITEMS.lastIndex) {
                        HorizontalDivider(color = c.border)
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // Feedback Card
        Button(
            onClick = onOpenFeedback,
            shape = RoundedCornerShape(20.dp),
            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
            modifier = Modifier.fillMaxWidth().height(52.dp),
        ) {
            Icon(Icons.Rounded.ChatBubbleOutline, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Написать отзыв или сообщить об ошибке", fontSize = 14.sp, fontWeight = FontWeight.Bold)
        }

        Spacer(Modifier.height(14.dp))

        // Collector card: "Юники" (6 easter eggs)
        val found = state.prefs.foundUnics
        GlassCard(cornerRadius = 24.dp, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Коллекция «Юники»", color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    TonePill("${found.size} / ${ScheduleEngine.EASTER_EGGS.size}", c.gold, c.goldSoft)
                }
                Spacer(Modifier.height(10.dp))
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    ScheduleEngine.EASTER_EGGS.forEach { egg ->
                        val unlocked = egg.id in found
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (unlocked) c.goldSoft else c.surfaceSoft,
                            border = BorderStroke(1.dp, if (unlocked) c.goldBorder else c.border),
                        ) {
                            Text(
                                text = if (unlocked) "✦ ${egg.label}" else "???",
                                color = if (unlocked) c.gold else c.muted,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            )
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        Text(
            text = "Данные: bteu.by · работает полностью офлайн",
            color = c.muted,
            fontSize = 12.sp,
            modifier = Modifier.align(Alignment.CenterHorizontally),
        )
    }

    if (showLangDialog && langs.isNotEmpty()) {
        AlertDialog(
            onDismissRequest = { showLangDialog = false },
            containerColor = c.surface,
            title = { Text("Выберите язык потока", color = c.text, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    langs.forEach { (code, label) ->
                        val active = code == state.prefs.langCode
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    onSetLanguage(code)
                                    showLangDialog = false
                                }
                                .padding(horizontal = 8.dp, vertical = 10.dp),
                        ) {
                            RadioButton(selected = active, onClick = {
                                onSetLanguage(code)
                                showLangDialog = false
                            })
                            Spacer(Modifier.width(8.dp))
                            Text(label, color = c.text, fontSize = 15.sp)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showLangDialog = false }) { Text("Закрыть") }
            },
        )
    }
}

@Composable
private fun SettingsRow(
    icon: ImageVector,
    title: String,
    value: String,
    onClick: () -> Unit,
) {
    val c = LocalUnicColors.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 14.dp),
    ) {
        Icon(icon, contentDescription = null, tint = c.accentStrong, modifier = Modifier.size(20.dp))
        Spacer(Modifier.width(12.dp))
        Text(title, color = c.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
        Text(value, color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.width(4.dp))
        Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = c.muted, modifier = Modifier.size(18.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomPaletteSheet(
    initial: CustomThemeColors,
    onSave: (CustomThemeColors) -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    var bgHex by remember(initial) { mutableStateOf(initial.background) }
    var surfaceHex by remember(initial) { mutableStateOf(initial.surface) }
    var accentHex by remember(initial) { mutableStateOf(initial.accent) }
    var textHex by remember(initial) { mutableStateOf(initial.text) }
    var mutedHex by remember(initial) { mutableStateOf(initial.muted) }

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
            TonePill("СВОЯ ПАЛИТРА", c.accentStrong, c.accentSoft)
            Spacer(Modifier.height(8.dp))
            Text("Настройка цветов HEX", color = c.text, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(12.dp))

            ColorTokenEditor("Фон", bgHex) { bgHex = it }
            ColorTokenEditor("Карточки", surfaceHex) { surfaceHex = it }
            ColorTokenEditor("Акцент", accentHex) { accentHex = it }
            ColorTokenEditor("Текст", textHex) { textHex = it }
            ColorTokenEditor("Приглушённый", mutedHex) { mutedHex = it }

            Spacer(Modifier.height(14.dp))
            Button(
                onClick = {
                    onSave(
                        CustomThemeColors(
                            background = bgHex,
                            surface = surfaceHex,
                            accent = accentHex,
                            text = textHex,
                            muted = mutedHex,
                        )
                    )
                    onDismiss()
                },
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                modifier = Modifier.fillMaxWidth().height(48.dp),
            ) {
                Text("Применить свою палитру", fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(14.dp))
        }
    }
}

@Composable
private fun ColorTokenEditor(
    label: String,
    hex: String,
    onChange: (String) -> Unit,
) {
    val c = LocalUnicColors.current
    val previewColor = parseHexColor(hex, c.accent)
    var r by remember(hex) { mutableFloatStateOf(previewColor.red) }
    var g by remember(hex) { mutableFloatStateOf(previewColor.green) }
    var b by remember(hex) { mutableFloatStateOf(previewColor.blue) }

    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .clip(CircleShape)
                        .background(Color(r, g, b))
                        .border(1.dp, c.borderStrong, CircleShape),
                )
                Text(label, color = c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Text(colorToHex(Color(r, g, b)), color = c.muted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
            Slider(
                value = r,
                onValueChange = { r = it; onChange(colorToHex(Color(r, g, b))) },
                colors = SliderDefaults.colors(thumbColor = Color(0xFFFF6B6B), activeTrackColor = Color(0xFFFF6B6B)),
                modifier = Modifier.weight(1f),
            )
            Slider(
                value = g,
                onValueChange = { g = it; onChange(colorToHex(Color(r, g, b))) },
                colors = SliderDefaults.colors(thumbColor = Color(0xFF4CD964), activeTrackColor = Color(0xFF4CD964)),
                modifier = Modifier.weight(1f),
            )
            Slider(
                value = b,
                onValueChange = { b = it; onChange(colorToHex(Color(r, g, b))) },
                colors = SliderDefaults.colors(thumbColor = Color(0xFF5D8DFF), activeTrackColor = Color(0xFF5D8DFF)),
                modifier = Modifier.weight(1f),
            )
        }
    }
}
