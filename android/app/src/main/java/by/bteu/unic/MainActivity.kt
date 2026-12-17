package by.bteu.unic

import android.content.Intent
import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.*
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.MainTab
import by.bteu.unic.model.ScheduleViewMode
import by.bteu.unic.model.SubScreen
import by.bteu.unic.ui.UnicViewModel
import by.bteu.unic.ui.components.*
import by.bteu.unic.ui.motion.CosmicAmbientBackground
import by.bteu.unic.ui.motion.FloatingGlassTabBar
import by.bteu.unic.ui.motion.UnicBurstOverlay
import by.bteu.unic.ui.screens.*
import by.bteu.unic.ui.theme.LocalUnicColors
import by.bteu.unic.ui.theme.UnicTheme

class MainActivity : ComponentActivity() {
    private val viewModel: UnicViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val state by viewModel.uiState.collectAsStateWithLifecycle()
            val lifecycleOwner = LocalLifecycleOwner.current

            DisposableEffect(lifecycleOwner) {
                val observer = LifecycleEventObserver { _, event ->
                    if (event == Lifecycle.Event.ON_RESUME) {
                        viewModel.refreshClock()
                    }
                }
                lifecycleOwner.lifecycle.addObserver(observer)
                onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
            }

            UnicTheme(
                appearanceMode = state.prefs.appearanceMode,
                paletteId = state.prefs.paletteId,
                customColors = state.prefs.customColors,
            ) {
                val c = LocalUnicColors.current
                val context = LocalContext.current
                var rootSize by remember { mutableStateOf(IntSize.Zero) }

                SideEffect {
                    enableEdgeToEdge(
                        statusBarStyle = if (c.isLight) {
                            SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                        } else {
                            SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                        },
                        navigationBarStyle = if (c.isLight) {
                            SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                        } else {
                            SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                        },
                    )
                }

                BackHandler(enabled = state.subScreen != null && state.prefs.groupName != null) {
                    viewModel.closeSubScreen()
                }

                val showPicker = state.prefs.groupName == null || state.subScreen == SubScreen.PICKER

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .onSizeChanged { rootSize = it }
                        .pointerInput(Unit) {
                            awaitPointerEventScope {
                                while (true) {
                                    val event = awaitPointerEvent(PointerEventPass.Initial)
                                    if (event.type == PointerEventType.Press) {
                                        val pos = event.changes.firstOrNull()?.position
                                        if (pos != null && rootSize.width > 0 && rootSize.height > 0) {
                                            viewModel.recordTapRatio(
                                                xRatio = pos.x / rootSize.width,
                                                yRatio = pos.y / rootSize.height,
                                            )
                                        }
                                    }
                                }
                            }
                        },
                ) {
                    CosmicAmbientBackground()

                    val screenKey: Any = when {
                        showPicker -> "picker"
                        state.subScreen == SubScreen.CALLS -> "calls"
                        state.subScreen == SubScreen.FEEDBACK -> "feedback"
                        else -> state.activeTab
                    }

                    AnimatedContent(
                        targetState = screenKey,
                        transitionSpec = {
                            (fadeIn(tween(durationMillis = 140, delayMillis = 65, easing = FastOutSlowInEasing)) +
                                scaleIn(initialScale = 0.985f, animationSpec = tween(durationMillis = 150, delayMillis = 65, easing = FastOutSlowInEasing)))
                                .togetherWith(fadeOut(tween(durationMillis = 65, easing = LinearEasing)))
                                .using(SizeTransform(clip = false))
                        },
                        label = "rootScreenTransition",
                    ) { target ->
                        when (target) {
                            "picker" -> PickerScreen(
                                state = state,
                                clockFlow = viewModel.clockState,
                                canGoBack = state.prefs.groupName != null,
                                onBack = { viewModel.closeSubScreen() },
                                onSelectFaculty = { viewModel.setPickerFaculty(it) },
                                onQueryChange = { viewModel.setPickerQuery(it) },
                                onPickGroup = { viewModel.pickGroupAndConfirmIfNoLang(it) },
                                onPickLang = { viewModel.selectPickerLang(it) },
                                onConfirm = { viewModel.confirmPicker() },
                                onToggleHoliday = { key, collapsed -> viewModel.toggleHolidayBannerCollapsed(key, collapsed) },
                                onSnowflakeTap = { viewModel.handleWinterCrystalTap() },
                                onSemesterTap = {
                                    viewModel.discoverUnic("semester-insider", "Юник «Секрет семестра» найден! План семестра под контролем.")
                                },
                            )

                            "calls" -> CallsScreen(
                                state = state,
                                clockFlow = viewModel.clockState,
                                onBack = { viewModel.closeSubScreen() },
                                onDiscoverEighthPair = {
                                    viewModel.discoverUnic("eighth-pair", "Юник «Восьмая пара» открыт! Хорошо, что её всё же нет в сетке.")
                                },
                            )

                            "feedback" -> FeedbackScreen(
                                groupName = state.prefs.groupName,
                                onBack = { viewModel.closeSubScreen() },
                                onSubmit = { topic, text, contact -> viewModel.submitFeedback(topic, text, contact) },
                            )

                            MainTab.SCHEDULE -> ScheduleScreen(
                                state = state,
                                clockFlow = viewModel.clockState,
                                onOpenPicker = { viewModel.openSubScreen(SubScreen.PICKER) },
                                onSetViewMode = { viewModel.setViewMode(it) },
                                onShiftDay = { viewModel.shiftDay(it) },
                                onJumpToday = { viewModel.jumpToday() },
                                onJumpTomorrow = { viewModel.jumpTomorrow() },
                                onOpenCalendar = { viewModel.openCalendar(true) },
                                onOpenDayFromWeek = { viewModel.openDayFromWeek(it) },
                                onTeacherClick = { k, l -> viewModel.openTeacher(k, l) },
                                onEditLesson = { viewModel.openEditLesson(it) },
                                onAddCustomLesson = { viewModel.openAddCustomLesson() },
                                onHighlightSlot = { viewModel.triggerSlotHighlight(it) },
                                onToggleHoliday = { key, collapsed -> viewModel.toggleHolidayBannerCollapsed(key, collapsed) },
                                onSnowflakeTap = { viewModel.handleWinterCrystalTap() },
                                onBrandTap = { viewModel.handleWinterCrystalTap() },
                            )

                            MainTab.EXAMS -> SessionScreen(
                                state = state,
                                clockFlow = viewModel.clockState,
                                onSetFilter = { viewModel.setSessionFilter(it) },
                                onTeacherClick = { k, l -> viewModel.openTeacher(k, l) },
                                onToggleHoliday = { key, collapsed -> viewModel.toggleHolidayBannerCollapsed(key, collapsed) },
                                onSnowflakeTap = { viewModel.handleWinterCrystalTap() },
                            )

                            MainTab.PROFILE -> ProfileSettingsScreen(
                                state = state,
                                onOpenPicker = { viewModel.openSubScreen(SubScreen.PICKER) },
                                onSetLanguage = { viewModel.setLanguage(it) },
                                onNoLangToast = {
                                    viewModel.showToast("Для этой группы нет разделения на языки")
                                },
                                onOpenOverridesList = { viewModel.openOverridesList(true) },
                                onOpenShortcutSheet = { viewModel.openShortcutSheet(true) },
                                onSetDesignMode = { viewModel.setDesignMode(it) },
                                onSetAppearance = { viewModel.setAppearance(it) },
                                onSetPalette = { viewModel.setPalette(it) },
                                onOpenCustomPalette = { viewModel.openCustomPaletteSheet(true) },
                                onResetTheme = { viewModel.resetTheme() },
                                onSetHolidayMode = { viewModel.setHolidayMode(it) },
                                onOpenWeek = {
                                    viewModel.setViewMode(ScheduleViewMode.WEEK)
                                    viewModel.selectTab(MainTab.SCHEDULE)
                                },
                                onOpenCalls = { viewModel.openSubScreen(SubScreen.CALLS) },
                                onOpenFeedback = { viewModel.openSubScreen(SubScreen.FEEDBACK) },
                                onSyncSchedule = { viewModel.syncScheduleNow() },
                                onDiscoverProfileStar = {
                                    viewModel.discoverUnic("profile-star", "Юник «Звезда профиля» открыт!")
                                },
                            )
                        }
                    }

                    // Floating Native Glass TabBar with light translucent edge fade
                    AnimatedVisibility(
                        visible = !showPicker && state.subScreen == null,
                        enter = slideInVertically(spring(dampingRatio = 0.82f)) { it } + fadeIn(),
                        exit = slideOutVertically { it } + fadeOut(),
                        modifier = Modifier.align(Alignment.BottomCenter),
                    ) {
                        Box(
                            contentAlignment = Alignment.BottomCenter,
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(
                                    Brush.verticalGradient(
                                        0f to Color.Transparent,
                                        0.60f to c.bg.copy(alpha = 0.34f),
                                        1f to c.bg.copy(alpha = 0.68f),
                                    )
                                ),
                        ) {
                            FloatingGlassTabBar(
                                selectedTab = state.activeTab,
                                onSelect = { viewModel.selectTab(it) },
                            )
                        }
                    }

                    // Coordinate-aware particle burst & Toast overlay when discovering a Unic
                    UnicBurstOverlay(
                        burstKey = state.burstKey,
                        originXRatio = state.burstXRatio,
                        originYRatio = state.burstYRatio,
                    )

                    AnimatedVisibility(
                        visible = state.toastMessage != null,
                        enter = slideInVertically(spring(dampingRatio = 0.72f)) { -it } + fadeIn(),
                        exit = slideOutVertically { -it } + fadeOut(),
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .statusBarsPadding()
                            .padding(top = 14.dp, start = 18.dp, end = 18.dp),
                    ) {
                        Surface(
                            shape = RoundedCornerShape(22.dp),
                            color = c.surfaceStrong.copy(alpha = 0.92f),
                            border = BorderStroke(1.dp, if (state.toastIsUnic) c.goldBorder else c.glassFrostedBorder),
                            shadowElevation = 18.dp,
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(horizontal = 18.dp, vertical = 11.dp),
                            ) {
                                if (state.toastIsUnic) {
                                    Text(
                                        text = "✦ СЕКРЕТ ОТКРЫТ ✦",
                                        color = c.gold,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        letterSpacing = 1.sp,
                                    )
                                    Spacer(Modifier.height(2.dp))
                                }
                                Text(
                                    text = state.toastMessage.orEmpty(),
                                    color = c.text,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }
                    }
                }

                // Bottom Sheets
                if (state.showCalendarSheet) {
                    val clock by viewModel.clockState.collectAsStateWithLifecycle()
                    CustomCalendarSheet(
                        data = state.data,
                        groupName = state.prefs.groupName,
                        langCode = state.prefs.langCode,
                        overrides = state.prefs.overrides,
                        selectedIso = state.selectedDate,
                        today = clock.today,
                        visibleMonth = state.calendarMonth,
                        calendarMarks = state.calendarMarks,
                        onShiftMonth = { viewModel.shiftCalendarMonth(it) },
                        onJumpMonthToday = { viewModel.resetCalendarToToday() },
                        onSelectDate = { viewModel.selectDate(it) },
                        onDismiss = { viewModel.openCalendar(false) },
                    )
                }

                val tLabel = state.teacherSheetLabel
                if (state.teacherSheetKey != null && tLabel != null) {
                    val clock by viewModel.clockState.collectAsStateWithLifecycle()
                    TeacherScheduleSheet(
                        teacherLabel = tLabel,
                        days = state.teacherDays,
                        loading = state.teacherLoading,
                        today = clock.today,
                        nowMinutes = clock.now.hour * 60 + clock.now.minute,
                        onDismiss = { viewModel.closeTeacher() },
                    )
                }

                if (state.editSheetLesson != null || state.editSheetNewMode) {
                    val activeWeekType = remember(state.selectedDate, state.data.weekCalendar) {
                        ScheduleEngine.resolveWeekType(
                            state.selectedDate,
                            state.data.weekCalendar,
                            state.data.meta.semesterStart.ifBlank { "2026-09-14" },
                        )
                    }
                    LessonEditSheet(
                        lesson = state.editSheetLesson,
                        isNewMode = state.editSheetNewMode,
                        selectedIso = state.selectedDate,
                        weekType = activeWeekType,
                        onSave = { subject, start, end, type, room, teacher, scope ->
                            viewModel.saveLessonOverride(subject, start, end, type, room, teacher, scope)
                        },
                        onHide = { scope -> viewModel.hideLesson(scope) },
                        onReset = { ovId -> viewModel.resetLessonOverride(ovId) },
                        onDismiss = { viewModel.closeEditLesson() },
                    )
                }

                if (state.showOverridesListSheet) {
                    OverridesListSheet(
                        groupName = state.prefs.groupName,
                        overrides = state.prefs.overrides,
                        onDelete = { viewModel.removeOverride(it) },
                        onClearAll = { viewModel.clearGroupOverrides() },
                        onDismiss = { viewModel.openOverridesList(false) },
                    )
                }

                if (state.showShortcutSheet) {
                    HomeShortcutSheet(
                        groupName = state.prefs.groupName,
                        onPinShortcut = {
                            if (ShortcutManagerCompat.isRequestPinShortcutSupported(context)) {
                                val intent = Intent(context, MainActivity::class.java).apply {
                                    action = Intent.ACTION_VIEW
                                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                                }
                                val g = state.prefs.groupName
                                val shortcut = ShortcutInfoCompat.Builder(context, "unic_schedule_${g ?: "home"}")
                                    .setShortLabel(g?.let { "UNIC · $it" } ?: "UNIC")
                                    .setLongLabel(g?.let { "Расписание $it" } ?: "Расписание БТЭУ ПК")
                                    .setIcon(IconCompat.createWithResource(context, R.mipmap.ic_launcher))
                                    .setIntent(intent)
                                    .build()
                                ShortcutManagerCompat.requestPinShortcut(context, shortcut, null)
                            } else {
                                viewModel.showToast("Добавьте виджет или ярлык через меню лаунчера Android")
                            }
                        },
                        onDismiss = { viewModel.openShortcutSheet(false) },
                    )
                }

                if (state.showCustomPaletteSheet) {
                    CustomPaletteSheet(
                        initial = state.prefs.customColors,
                        isLight = c.isLight,
                        onSave = { viewModel.saveCustomColors(it) },
                        onDismiss = { viewModel.openCustomPaletteSheet(false) },
                    )
                }
            }
        }
    }
}
