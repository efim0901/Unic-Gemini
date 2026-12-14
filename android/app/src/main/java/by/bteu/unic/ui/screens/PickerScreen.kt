package by.bteu.unic.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.R
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.HolidayMode
import by.bteu.unic.model.SpatialKind
import by.bteu.unic.ui.UnicUiState
import by.bteu.unic.ui.components.HolidayBannerCard
import by.bteu.unic.ui.components.SpatialEmptyCard
import by.bteu.unic.ui.components.TonePill
import by.bteu.unic.ui.components.UnicBrandPill
import by.bteu.unic.ui.motion.GlassCard
import by.bteu.unic.ui.motion.SpatialHeroArt
import by.bteu.unic.ui.theme.LocalUnicColors

@Composable
fun PickerScreen(
    state: UnicUiState,
    canGoBack: Boolean,
    onBack: () -> Unit,
    onSelectFaculty: (String) -> Unit,
    onQueryChange: (String) -> Unit,
    onPickGroup: (String) -> Unit,
    onPickLang: (String) -> Unit,
    onConfirm: () -> Unit,
    onToggleHoliday: (String, Boolean) -> Unit,
    onSnowflakeTap: () -> Unit,
    onSemesterTap: () -> Unit,
) {
    val c = LocalUnicColors.current
    val scroll = rememberScrollState()
    val holiday = if (state.prefs.holidayMode == HolidayMode.AUTO) ScheduleEngine.holidayState(state.now) else null

    val faculty = state.data.faculties.firstOrNull { it.code == state.pickerFacultyCode }
        ?: state.data.faculties.firstOrNull()
    val queryKey = ScheduleEngine.searchKey(state.pickerQuery)
    val filteredGroups = remember(faculty, queryKey) {
        val list = faculty?.groups.orEmpty()
        if (queryKey.isEmpty()) list
        else list.filter { ScheduleEngine.searchKey(it).contains(queryKey) }
    }
    val byCourse = remember(filteredGroups) {
        filteredGroups.groupBy { ScheduleEngine.courseOf(it) }.toSortedMap()
    }
    val langs = remember(state.data, state.pickerGroupCandidate) {
        ScheduleEngine.languagesOf(state.data, state.pickerGroupCandidate)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scroll)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp),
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

        // Top nav
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth(),
        ) {
            UnicBrandPill()
            if (canGoBack) {
                Surface(
                    onClick = onBack,
                    shape = CircleShape,
                    color = c.surfaceGlass,
                    border = BorderStroke(1.dp, c.borderStrong),
                    modifier = Modifier.size(40.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.ChevronLeft, contentDescription = "Назад", tint = c.text)
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // Campus Hero Stage
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(28.dp))
                .background(
                    Brush.linearGradient(
                        listOf(c.accent.copy(alpha = if (c.isLight) 0.14f else 0.25f), c.surfaceGlass)
                    )
                )
                .border(1.dp, c.borderStrong, RoundedCornerShape(28.dp))
                .padding(horizontal = 20.dp, vertical = 18.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                    TonePill(
                        text = state.data.meta.semester.uppercase(),
                        toneColor = c.gold,
                        softColor = c.goldSoft,
                        modifier = Modifier.clickable(onClick = onSemesterTap),
                    )
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = "Расписание БТЭУ ПК",
                        color = c.text,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = (-0.5).sp,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Цифровое пространство учебного кампуса",
                        color = c.muted,
                        fontSize = 13.sp,
                    )
                }
                SpatialHeroArt(
                    resId = R.drawable.art_campus,
                    modifier = Modifier.size(116.dp),
                )
            }
        }

        Spacer(Modifier.height(16.dp))

        // Faculty panel
        GlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Факультет", color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    state.data.faculties.forEach { fac ->
                        val active = fac.code == faculty?.code
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(18.dp))
                                .background(if (active) c.accentSoft else c.surfaceSoft)
                                .border(1.dp, if (active) c.accentBorder else c.border, RoundedCornerShape(18.dp))
                                .clickable { onSelectFaculty(fac.code) }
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

        Spacer(Modifier.height(14.dp))

        // Group search & course grid
        GlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Группа", color = c.muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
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
                    modifier = Modifier.fillMaxWidth(),
                )

                Spacer(Modifier.height(14.dp))

                if (byCourse.isEmpty()) {
                    SpatialEmptyCard(
                        kind = SpatialKind.SEARCH,
                        title = "Группа не найдена",
                        subtitle = "По запросу «${state.pickerQuery}» ничего не нашлось. Проверьте букву и номер, например «П-11».",
                        primaryActionText = "Сбросить поиск",
                        onPrimaryAction = { onQueryChange("") },
                    )
                } else {
                    byCourse.forEach { (course, groups) ->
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
                        Spacer(Modifier.height(8.dp))
                        // 4-column responsive flow grid
                        val chunked = groups.chunked(4)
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
                        Spacer(Modifier.height(14.dp))
                    }
                }

                // Language selector if chosen group has language streams
                AnimatedVisibility(
                    visible = langs.isNotEmpty(),
                    enter = fadeIn() + slideInVertically(spring(dampingRatio = 0.75f)) { it / 3 },
                ) {
                    Column(modifier = Modifier.padding(top = 4.dp)) {
                        Text("Язык", color = c.text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            langs.forEach { (code, label) ->
                                val active = code == state.pickerLangCandidate
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (active) c.accent else c.surfaceSoft)
                                        .border(1.dp, if (active) c.accentStrong else c.border, RoundedCornerShape(14.dp))
                                        .clickable { onPickLang(code) }
                                        .padding(horizontal = 10.dp, vertical = 10.dp),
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

                if (faculty != null) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${faculty.displayShort} · ${ScheduleEngine.groupsLabel(faculty.groups.size)}",
                        color = c.muted,
                        fontSize = 12.sp,
                    )
                }
            }
        }

        Spacer(Modifier.height(16.dp))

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
            modifier = Modifier.align(Alignment.CenterHorizontally),
        )
        Spacer(Modifier.height(24.dp))
    }
}
