package by.bteu.unic.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.HolidayMode
import by.bteu.unic.model.SpatialKind
import by.bteu.unic.ui.ClockState
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.HolidayBannerCard
import by.bteu.unic.ui.components.SpatialEmptyCard
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.components.UnicBrandPill
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.GlassTier
import by.bteu.unic.ui.motion.SpatialHeroArt
import by.bteu.unic.ui.motion.bounceClick
import by.bteu.unic.ui.theme.LocalUnicColors
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

@Composable
fun PickerScreen(
    state: UnicUiState,
    clockFlow: StateFlow<ClockState>,
    canGoBack: Boolean,
    onBack: () -> Unit,
    onSelectFaculty: (String) -> Unit,
    onQueryChange: (String) -> Unit,
    onPickGroup: (String) -> Unit,
    onPickLang: (String?) -> Unit,
    onConfirm: () -> Unit,
    onToggleHoliday: (String, Boolean) -> Unit,
    onSnowflakeTap: () -> Unit,
    onSemesterTap: () -> Unit,
) {
    val c = LocalUnicColors.current
    val today by remember(clockFlow) { clockFlow.map { it.today }.distinctUntilChanged() }
        .collectAsStateWithLifecycle(initialValue = ScheduleEngine.minskNow().toLocalDate())
    val holiday = if (state.prefs.holidayMode == HolidayMode.AUTO) ScheduleEngine.holidayState(today.atStartOfDay()) else null
    val isSearching = state.pickerQuery.isNotBlank()

    val faculty = remember(state.data.faculties, state.pickerFacultyCode) {
        state.data.faculties.firstOrNull { it.code == state.pickerFacultyCode }
            ?: state.data.faculties.firstOrNull()
    }
    val queryKey = remember(state.pickerQuery) { ScheduleEngine.searchKey(state.pickerQuery) }
    val filteredGroups = remember(faculty, queryKey) {
        val list = faculty?.groups.orEmpty()
        if (queryKey.isEmpty()) list
        else list.filter { ScheduleEngine.searchKey(it).contains(queryKey) }
    }
    val courseEntries = remember(filteredGroups) {
        filteredGroups.groupBy { ScheduleEngine.courseOf(it) }.toSortedMap().entries.toList()
    }
    val langs = remember(state.data, state.pickerGroupCandidate) {
        ScheduleEngine.languagesOf(state.data, state.pickerGroupCandidate)
    }

    val artSize by animateDpAsState(
        targetValue = if (isSearching) 72.dp else 110.dp,
        animationSpec = spring(dampingRatio = 0.78f, stiffness = 360f),
        label = "campusSize",
    )
    val artAlpha by animateFloatAsState(
        targetValue = if (isSearching) 0.45f else 1f,
        animationSpec = spring(stiffness = 380f),
        label = "campusAlpha",
    )

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        if (holiday != null) {
            item(key = "picker_holiday") {
                HolidayBannerCard(
                    greeting = holiday,
                    collapsed = state.prefs.holidayCollapsedDay == holiday.key,
                    onToggleCollapse = { onToggleHoliday(holiday.key, state.prefs.holidayCollapsedDay != holiday.key) },
                    onSnowflakeTap = onSnowflakeTap,
                )
            }
        }

        // Top nav
        item(key = "picker_topbar") {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                UnicBrandPill()
                if (canGoBack) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(c.surfaceGlass)
                            .border(1.dp, c.borderStrong, CircleShape)
                            .bounceClick(pressedScale = 0.92f, onClick = onBack),
                    ) {
                        Icon(Icons.Rounded.ChevronLeft, contentDescription = "Назад", tint = c.text)
                    }
                }
            }
        }

        // Campus Hero Stage
        item(key = "picker_hero") {
            val shape = RoundedCornerShape(28.dp)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(
                        Brush.linearGradient(
                            listOf(c.accent.copy(alpha = if (c.isLight) 0.14f else 0.25f), c.surfaceGlass)
                        )
                    )
                    .border(1.dp, Brush.verticalGradient(listOf(c.specularTop, c.borderStrong)), shape)
                    .padding(horizontal = 20.dp, vertical = if (isSearching) 12.dp else 16.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        TonePill(
                            text = state.data.meta.semester.uppercase(),
                            toneColor = c.gold,
                            softColor = c.goldSoft,
                            modifier = Modifier.bounceClick(onClick = onSemesterTap),
                        )
                        Spacer(Modifier.height(if (isSearching) 6.dp else 8.dp))
                        Text(
                            text = "Расписание БТЭУ ПК",
                            color = c.text,
                            fontSize = if (isSearching) 20.sp else 23.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = (-0.5).sp,
                        )
                        if (!isSearching) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "Цифровое пространство учебного кампуса",
                                color = c.muted,
                                fontSize = 13.sp,
                            )
                        }
                    }
                    SpatialHeroArt(
                        resId = R.drawable.art_campus,
                        modifier = Modifier
                            .size(artSize)
                            .graphicsLayer { alpha = artAlpha },
                    )
                }
            }
        }

        // Faculty panel (equal card height via IntrinsicSize.Min)
        item(key = "picker_faculty") {
            GlassCard(tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Факультет", color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(10.dp))
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(IntrinsicSize.Min),
                    ) {
                        state.data.faculties.forEach { fac ->
                            val active = fac.code == faculty?.code
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(if (active) c.accentSoft else c.surfaceSoft)
                                    .border(1.dp, if (active) c.accentBorder else c.border, RoundedCornerShape(18.dp))
                                    .bounceClick { onSelectFaculty(fac.code) }
                                    .padding(14.dp),
                            ) {
                                Text(
                                    text = fac.displayShort,
                                    color = if (active) c.accentStrong else c.text,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                )
                                Spacer(Modifier.height(3.dp))
                                Text(
                                    text = fac.name,
                                    color = c.muted,
                                    fontSize = 12.sp,
                                    lineHeight = 16.sp,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Search header (separate lazy item so typing or scrolling never invalidates the whole grid)
        item(key = "picker_groups_search") {
            GlassCard(tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Группа", color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        if (faculty != null) {
                            Text(
                                text = "${faculty.displayShort} · ${ScheduleEngine.groupsLabel(filteredGroups.size)}",
                                color = c.muted,
                                fontSize = 12.sp,
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))

                    OutlinedTextField(
                        value = state.pickerQuery,
                        onValueChange = onQueryChange,
                        placeholder = { Text("Найти группу, например П-11", color = c.muted, fontSize = 14.sp) },
                        leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = c.muted) },
                        trailingIcon = {
                            if (state.pickerQuery.isNotEmpty()) {
                                IconButton(onClick = { onQueryChange("") }) {
                                    Icon(Icons.Rounded.Close, contentDescription = "Очистить", tint = c.muted)
                                }
                            }
                        },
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
        }

        if (courseEntries.isEmpty()) {
            item(key = "picker_groups_empty") {
                SpatialEmptyCard(
                    kind = SpatialKind.SEARCH,
                    title = "Группа не найдена",
                    subtitle = "По запросу «${state.pickerQuery}» ничего не нашлось. Проверьте букву и номер, например «П-11».",
                    primaryActionText = "Сбросить поиск",
                    onPrimaryAction = { onQueryChange("") },
                )
            }
        } else {
            // Each course section is its own lazy item for smooth scrolling and instant filter updates
            items(courseEntries, key = { (course, _) -> "picker_course_${faculty?.code}_$course" }) { (course, groups) ->
                GlassCard(tier = GlassTier.FROSTED, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("$course курс", color = c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.width(8.dp))
                            Surface(shape = RoundedCornerShape(999.dp), color = c.surfaceSoft) {
                                Text(
                                    text = groups.size.toString(),
                                    color = c.muted,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                )
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        val chunked = remember(groups) { groups.chunked(4) }
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            chunked.forEach { rowGroups ->
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                                    rowGroups.forEach { g ->
                                        val selected = g == state.pickerGroupCandidate
                                        Box(
                                            contentAlignment = Alignment.Center,
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(44.dp)
                                                .clip(RoundedCornerShape(14.dp))
                                                .background(if (selected) c.accent else c.surfaceSoft)
                                                .border(1.dp, if (selected) c.accentStrong else c.border, RoundedCornerShape(14.dp))
                                                .clickable { onPickGroup(g) },
                                        ) {
                                            Text(
                                                text = g,
                                                color = if (selected) Color.White else c.text,
                                                fontSize = 13.sp,
                                                fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
                                            )
                                        }
                                    }
                                    repeat(4 - rowGroups.size) {
                                        Spacer(Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        if (langs.isNotEmpty()) {
            item(key = "picker_lang") {
                AnimatedVisibility(
                    visible = true,
                    enter = fadeIn() + slideInVertically(spring(dampingRatio = 0.75f)) { it / 3 },
                ) {
                    GlassCard(tier = GlassTier.FROSTED, highlightBorder = true, modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text("Язык · ${state.pickerGroupCandidate ?: ""}", color = c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(8.dp))
                            @OptIn(ExperimentalLayoutApi::class)
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                val noneActive = state.pickerLangCandidate == null
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (noneActive) c.accent else c.surfaceSoft)
                                        .border(1.dp, if (noneActive) c.accentStrong else c.border, RoundedCornerShape(14.dp))
                                        .clickable { onPickLang(null) }
                                        .padding(horizontal = 14.dp, vertical = 10.dp),
                                ) {
                                    Text(
                                        text = "Не изучаю",
                                        color = if (noneActive) Color.White else c.text,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                                langs.forEach { (code, label) ->
                                    val active = code == state.pickerLangCandidate
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(if (active) c.accent else c.surfaceSoft)
                                            .border(1.dp, if (active) c.accentStrong else c.border, RoundedCornerShape(14.dp))
                                            .clickable { onPickLang(code) }
                                            .padding(horizontal = 14.dp, vertical = 10.dp),
                                    ) {
                                        Text(label, color = if (active) Color.White else c.text, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "У группы есть отдельные занятия языкового потока. Выберите свой.",
                                color = c.muted,
                                fontSize = 12.sp,
                            )
                        }
                    }
                }
            }
        }

        item(key = "picker_cta") {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = onConfirm,
                    enabled = state.pickerGroupCandidate != null,
                    shape = RoundedCornerShape(20.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth().height(54.dp),
                ) {
                    Text("Показать расписание", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.width(6.dp))
                    Icon(Icons.Rounded.ChevronRight, contentDescription = null)
                }
                Spacer(Modifier.height(10.dp))
                Text(
                    text = "Данные: bteu.by · стабильное расписание",
                    color = c.muted,
                    fontSize = 12.sp,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(20.dp))
            }
        }
    }
}
