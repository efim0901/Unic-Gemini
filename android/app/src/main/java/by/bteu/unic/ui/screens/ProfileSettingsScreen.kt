package by.bteu.unic.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.BuildConfig
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.ScreenHeroStage
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.motion.*
import by.bteu.unic.ui.theme.*

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileSettingsScreen(
    state: UnicUiState,
    onOpenPicker: () -> Unit,
    onSetLanguage: (String?) -> Unit,
    onNoLangToast: () -> Unit,
    onOpenOverridesList: () -> Unit,
    onOpenShortcutSheet: () -> Unit,
    onSetDesignMode: (DesignMode) -> Unit,
    onSetAppearance: (AppearanceMode) -> Unit,
    onSetPalette: (ThemePaletteId) -> Unit,
    onOpenCustomPalette: () -> Unit,
    onResetTheme: () -> Unit,
    onSetHolidayMode: (HolidayMode) -> Unit,
    onOpenWeek: () -> Unit,
    onOpenCalls: () -> Unit,
    onOpenFeedback: () -> Unit,
    onSyncSchedule: () -> Unit,
    onDiscoverProfileStar: () -> Unit,
) {
    val c = LocalUnicColors.current
    val context = LocalContext.current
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

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
    ) {
        item(key = "prof_hero") {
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
        }

        // Group, Language, Personal Overrides & Home Shortcut
        item(key = "prof_main_rows") {
            GlassCard(cornerRadius = 24.dp, tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(6.dp)) {
                    SettingsRow(
                        icon = Icons.Rounded.Groups,
                        title = "Моя группа",
                        value = groupName ?: "Не выбрана",
                        onClick = onOpenPicker,
                    )
                    HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                    val langValue = when {
                        langs.isEmpty() -> "Не нужен"
                        state.prefs.langCode == null -> "Не изучаю"
                        else -> langs.firstOrNull { it.first == state.prefs.langCode }?.second ?: "Не выбрано"
                    }
                    SettingsRow(
                        icon = Icons.Rounded.Translate,
                        title = "Мой язык",
                        value = langValue,
                        onClick = {
                            if (langs.isEmpty()) onNoLangToast() else showLangDialog = true
                        },
                    )
                    HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                    SettingsRow(
                        icon = Icons.Rounded.EditCalendar,
                        title = "Мои правки расписания",
                        value = if (groupOverridesCount > 0) "$groupOverridesCount" else "Нет",
                        onClick = onOpenOverridesList,
                    )
                    HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                    SettingsRow(
                        icon = Icons.Rounded.AddToHomeScreen,
                        title = "Расписание на главном экране",
                        value = "Ярлык",
                        onClick = onOpenShortcutSheet,
                    )
                }
            }
        }

        // Quick Tools: Week & Calls
        item(key = "prof_quick_tools") {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                GlassCard(cornerRadius = 22.dp, tier = GlassTier.FROSTED, onClick = onOpenWeek, modifier = Modifier.weight(1f)) {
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
                GlassCard(cornerRadius = 22.dp, tier = GlassTier.FROSTED, onClick = onOpenCalls, modifier = Modifier.weight(1f)) {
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
        }

        // Design & Appearance
        item(key = "prof_design") {
            GlassCard(cornerRadius = 24.dp, tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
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
                                    .bounceClick { onSetDesignMode(dm) }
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
                                .bounceClick(onClick = onResetTheme)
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
                                            .bounceClick { onSetPalette(pal) }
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

                        val customActive = state.prefs.paletteId == ThemePaletteId.CUSTOM
                        val customShape = RoundedCornerShape(16.dp)
                        Surface(
                            shape = customShape,
                            color = if (customActive) c.accentSoft else c.surfaceSoft,
                            border = BorderStroke(1.dp, if (customActive) c.accentBorder else c.border),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(customShape)
                                .bounceClick(onClick = onOpenCustomPalette),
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
                                        Text("5 цветов HEX + предпросмотр", color = c.muted, fontSize = 11.sp)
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
                                    .bounceClick { onSetHolidayMode(hm) }
                                    .padding(12.dp),
                            ) {
                                Text(hm.title, color = if (active) c.accentStrong else c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                Text(hm.subtitle, color = c.muted, fontSize = 11.sp, lineHeight = 14.sp)
                            }
                        }
                    }
                }
            }
        }

        // All 3 Useful BTEU Links
        item(key = "prof_links") {
            GlassCard(cornerRadius = 24.dp, tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(6.dp)) {
                    SettingsRow(
                        icon = Icons.Rounded.School,
                        title = "Официальный сайт БТЭУ ПК",
                        value = "bteu.by",
                        onClick = {
                            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://bteu.by/"))) }
                        },
                    )
                    HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                    SettingsRow(
                        icon = Icons.Rounded.LaptopMac,
                        title = "Дистанционное обучение",
                        value = "dot.i-bteu.by",
                        onClick = {
                            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://dot.i-bteu.by/"))) }
                        },
                    )
                    HorizontalDivider(color = c.border, modifier = Modifier.padding(horizontal = 14.dp))
                    SettingsRow(
                        icon = Icons.Rounded.Public,
                        title = "Расписание на сайте БТЭУ",
                        value = "Сайт",
                        onClick = {
                            runCatching {
                                context.startActivity(
                                    Intent(Intent.ACTION_VIEW, Uri.parse("https://bteu.by/studentu/obrazovanie-i-praktika/raspisanie-zanyatij/"))
                                )
                            }
                        },
                    )
                }
            }
        }

        // FAQ Accordion
        item(key = "prof_faq") {
            GlassCard(cornerRadius = 24.dp, tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Частые вопросы", color = c.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(10.dp))
                    ScheduleEngine.FAQ_ITEMS.forEachIndexed { idx, (q, a) ->
                        val open = expandedFaq == idx
                        val chev by animateFloatAsState(
                            targetValue = if (open) 180f else 0f,
                            animationSpec = spring(dampingRatio = 0.72f),
                            label = "faqChev",
                        )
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
                                    modifier = Modifier.rotate(chev),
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
        }

        // Feedback CTA
        item(key = "prof_feedback") {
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
        }

        // Conditional Easter Eggs ("Юники") Card — revealed as soon as at least 1 is discovered (newyear-v7.js:368)
        val found = state.prefs.foundUnics
        if (found.isNotEmpty()) {
            item(key = "prof_unics") {
                val total = ScheduleEngine.EASTER_EGGS.size.coerceAtLeast(1)
                GlassCard(cornerRadius = 24.dp, tier = GlassTier.CLEAR, goldBorder = true, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Юники · секреты", color = c.text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            TonePill("${found.size} / $total", c.gold, c.goldSoft)
                        }
                        Spacer(Modifier.height(10.dp))
                        ShimmerProgressBar(
                            progress = found.size.toFloat() / total,
                            fillColor = c.gold,
                            trackColor = c.borderStrong,
                            height = 6.dp,
                        )
                        Spacer(Modifier.height(12.dp))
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
            }
        }

        // Full Service Footer
        item(key = "prof_footer") {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Image(
                        painter = painterResource(R.drawable.art_ribbon),
                        contentDescription = null,
                        colorFilter = hueFilterFor(c.hueDegrees, c.hueSat),
                        modifier = Modifier.size(22.dp),
                    )
                    Text(
                        text = "UNIC · цифровой сервис расписания БТЭУ ПК",
                        color = c.text,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                Spacer(Modifier.height(4.dp))
                val updated = remember(state.data.meta.updated_at) {
                    ScheduleEngine.formatUpdatedAt(state.data.meta.updated_at)
                }
                val totalGroups = state.data.meta.total_groups.takeIf { it > 0 } ?: state.data.groups.size
                Text(
                    text = "Источник: bteu.by · база от $updated · $totalGroups групп · v${BuildConfig.VERSION_NAME}",
                    color = c.muted,
                    fontSize = 11.sp,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(10.dp))
                val syncBorder = if (state.scheduleStaleWarning) c.goldBorder else c.borderStrong
                val syncBg = if (state.scheduleStaleWarning) c.goldSoft else c.surfaceGlass
                val syncTint = if (state.scheduleStaleWarning) c.gold else c.accentStrong
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = syncBg,
                    border = BorderStroke(1.dp, syncBorder),
                    modifier = Modifier
                        .heightIn(min = 44.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .bounceClick(enabled = !state.scheduleSyncing, onClick = onSyncSchedule),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                    ) {
                        if (state.scheduleSyncing) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(14.dp),
                                strokeWidth = 2.dp,
                                color = syncTint,
                            )
                        } else {
                            Icon(
                                imageVector = if (state.scheduleStaleWarning) Icons.Rounded.CloudOff else Icons.Rounded.Sync,
                                contentDescription = null,
                                tint = syncTint,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                        Text(
                            text = when {
                                state.scheduleSyncing -> "Обновление базы…"
                                state.scheduleStaleWarning -> "Офлайн-база · Повторить"
                                else -> "Проверить обновления базы"
                            },
                            color = c.text,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
                if (!state.scheduleSyncError.isNullOrBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Нет связи с сервером (${state.scheduleSyncError})",
                        color = c.muted,
                        fontSize = 11.sp,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        }
    }

    if (showLangDialog && langs.isNotEmpty()) {
        AlertDialog(
            onDismissRequest = { showLangDialog = false },
            containerColor = c.surface,
            title = { Text("Язык потока", color = c.text, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    val radioColors = RadioButtonDefaults.colors(
                        selectedColor = c.accentStrong,
                        unselectedColor = c.muted,
                    )
                    val noneActive = state.prefs.langCode == null
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable {
                                onSetLanguage(null)
                                showLangDialog = false
                            }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                    ) {
                        RadioButton(
                            selected = noneActive,
                            colors = radioColors,
                            onClick = {
                                onSetLanguage(null)
                                showLangDialog = false
                            },
                        )
                        Spacer(Modifier.width(8.dp))
                        Text("Не изучаю", color = c.text, fontSize = 15.sp)
                    }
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
                            RadioButton(
                                selected = active,
                                colors = radioColors,
                                onClick = {
                                    onSetLanguage(code)
                                    showLangDialog = false
                                },
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(label, color = c.text, fontSize = 15.sp)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { showLangDialog = false },
                    colors = ButtonDefaults.textButtonColors(contentColor = c.accentStrong),
                ) { Text("Закрыть") }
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
            .bounceClick(pressedScale = 0.985f, onClick = onClick)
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
    isLight: Boolean,
    onSave: (CustomThemeColors) -> Unit,
    onDismiss: () -> Unit,
) {
    val c = LocalUnicColors.current
    var bgHex by remember(initial) { mutableStateOf(initial.background) }
    var surfaceHex by remember(initial) { mutableStateOf(initial.surface) }
    var accentHex by remember(initial) { mutableStateOf(initial.accent) }
    var textHex by remember(initial) { mutableStateOf(initial.text) }
    var mutedHex by remember(initial) { mutableStateOf(initial.muted) }

    val draftColors = remember(bgHex, surfaceHex, accentHex, textHex, mutedHex) {
        CustomThemeColors(bgHex, surfaceHex, accentHex, textHex, mutedHex)
    }
    val previewPalette = remember(draftColors, isLight) {
        buildUnicColors(isLight = isLight, palette = ThemePaletteId.CUSTOM, custom = draftColors)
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
                .padding(horizontal = 20.dp, vertical = 10.dp),
        ) {
            TonePill("СВОЯ ПАЛИТРА", c.accentStrong, c.accentSoft)
            Spacer(Modifier.height(8.dp))
            Text("Настройка цветов HEX", color = c.text, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(12.dp))

            // Live Miniature App Preview Card (theme-live-preview)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(previewPalette.bg)
                    .border(1.dp, previewPalette.borderStrong, RoundedCornerShape(22.dp))
                    .padding(14.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("UNIC · ПРЕДПРОСМОТР", color = previewPalette.muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(previewPalette.live))
                        Text("П-11", color = previewPalette.text, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
                Spacer(Modifier.height(10.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(previewPalette.surface)
                        .border(1.dp, previewPalette.border, RoundedCornerShape(16.dp))
                        .padding(12.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("10:15 – 11:50 · Лекция", color = previewPalette.accentStrong, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(previewPalette.accent)
                                .padding(horizontal = 10.dp, vertical = 3.dp),
                        ) {
                            val badgeText = remember(previewPalette.accent) {
                                if (contrastRatio(Color.White, previewPalette.accent) >= 3.0) {
                                    Color.White
                                } else {
                                    suggestContrastTextColor(previewPalette.accent)
                                }
                            }
                            Text("Ауд. 214", color = badgeText, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                    Text("Экономика организации", color = previewPalette.text, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    Text("Иванова Е. А.", color = previewPalette.muted, fontSize = 11.sp)
                }
            }

            Spacer(Modifier.height(10.dp))

            val textContrast = remember(previewPalette.text, previewPalette.surface) {
                contrastRatio(previewPalette.text, previewPalette.surface)
            }
            val contrastOk = textContrast >= 4.5
            val contrastStr = remember(textContrast) {
                String.format(java.util.Locale.US, "%.1f:1", textContrast)
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (contrastOk) c.tealSoft else c.examSoft)
                    .border(1.dp, if (contrastOk) c.teal.copy(alpha = 0.35f) else c.exam.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    Icon(
                        imageVector = if (contrastOk) Icons.Rounded.CheckCircle else Icons.Rounded.WarningAmber,
                        contentDescription = null,
                        tint = if (contrastOk) c.teal else c.exam,
                        modifier = Modifier.size(16.dp),
                    )
                    Text(
                        text = if (contrastOk) {
                            "Читаемость хорошая · $contrastStr"
                        } else {
                            "Низкий контраст текста: $contrastStr"
                        },
                        color = c.text,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                if (!contrastOk) {
                    Spacer(Modifier.width(8.dp))
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = c.surfaceStrong,
                        border = BorderStroke(1.dp, c.borderStrong),
                        modifier = Modifier
                            .heightIn(min = 36.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .bounceClick(pressedScale = 0.94f) {
                                textHex = colorToHex(suggestContrastTextColor(previewPalette.surface))
                            },
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        ) {
                            Text(
                                text = "Исправить",
                                color = c.accentStrong,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            ColorTokenEditor("Фон", bgHex) { bgHex = it }
            ColorTokenEditor("Карточки", surfaceHex) { surfaceHex = it }
            ColorTokenEditor("Акцент", accentHex) { accentHex = it }
            ColorTokenEditor("Текст", textHex) { textHex = it }
            ColorTokenEditor("Приглушённый", mutedHex) { mutedHex = it }

            Spacer(Modifier.height(14.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(
                    onClick = {
                        val defaults = CustomThemeColors()
                        bgHex = defaults.background
                        surfaceHex = defaults.surface
                        accentHex = defaults.accent
                        textHex = defaults.text
                        mutedHex = defaults.muted
                    },
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, c.borderStrong),
                    modifier = Modifier.height(48.dp),
                ) {
                    Text("Сбросить", color = c.text)
                }
                val applyContentColor = remember(previewPalette.accent) {
                    if (contrastRatio(Color.White, previewPalette.accent) >= 3.0) {
                        Color.White
                    } else {
                        suggestContrastTextColor(previewPalette.accent)
                    }
                }
                Button(
                    onClick = {
                        onSave(draftColors)
                        onDismiss()
                    },
                    shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = previewPalette.accent,
                        contentColor = applyContentColor,
                    ),
                    modifier = Modifier.weight(1f).height(48.dp),
                ) {
                    Text("Применить", fontWeight = FontWeight.Bold)
                }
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
    var textDraft by remember(hex) { mutableStateOf(hex) }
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
                        .size(22.dp)
                        .clip(CircleShape)
                        .background(Color(r, g, b))
                        .border(1.dp, c.borderStrong, CircleShape),
                )
                Text(label, color = c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            OutlinedTextField(
                value = textDraft,
                onValueChange = { raw ->
                    textDraft = raw
                    if (isValidHexColor(raw)) {
                        val normalized = if (raw.startsWith("#")) raw.uppercase() else "#${raw.uppercase()}"
                        onChange(normalized)
                    }
                },
                singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = c.text,
                    unfocusedTextColor = c.text,
                    cursorColor = c.accentStrong,
                    focusedBorderColor = c.accentStrong,
                    unfocusedBorderColor = c.borderStrong,
                    focusedContainerColor = c.surfaceSoft,
                    unfocusedContainerColor = c.surfaceSoft,
                ),
                textStyle = LocalTextStyle.current.copy(color = c.text, fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                modifier = Modifier.width(116.dp),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
            Slider(
                value = r,
                onValueChange = {
                    r = it
                    val nextHex = colorToHex(Color(r, g, b))
                    textDraft = nextHex
                    onChange(nextHex)
                },
                colors = SliderDefaults.colors(thumbColor = Color(0xFFFF6B6B), activeTrackColor = Color(0xFFFF6B6B)),
                modifier = Modifier.weight(1f),
            )
            Slider(
                value = g,
                onValueChange = {
                    g = it
                    val nextHex = colorToHex(Color(r, g, b))
                    textDraft = nextHex
                    onChange(nextHex)
                },
                colors = SliderDefaults.colors(thumbColor = Color(0xFF4CD964), activeTrackColor = Color(0xFF4CD964)),
                modifier = Modifier.weight(1f),
            )
            Slider(
                value = b,
                onValueChange = {
                    b = it
                    val nextHex = colorToHex(Color(r, g, b))
                    textDraft = nextHex
                    onChange(nextHex)
                },
                colors = SliderDefaults.colors(thumbColor = Color(0xFF5D8DFF), activeTrackColor = Color(0xFF5D8DFF)),
                modifier = Modifier.weight(1f),
            )
        }
    }
}
