package by.bteu.unic

import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.*
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.model.MainTab
import by.bteu.unic.model.ScheduleViewMode
import by.bteu.unic.model.SubScreen
import by.bteu.unic.ui.UnicViewModel
import by.bteu.unic.ui.components.CustomCalendarSheet
import by.bteu.unic.ui.components.LessonEditSheet
import by.bteu.unic.ui.components.OverridesListSheet
import by.bteu.unic.ui.components.TeacherScheduleSheet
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
            val state by viewModel.uiState.collectAsState()

            UnicTheme(
                appearanceMode = state.prefs.appearanceMode,
                paletteId = state.prefs.paletteId,
                customColors = state.prefs.customColors,
            ) {
                val c = LocalUnicColors.current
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

                // Back button handling for sub-screens
                BackHandler(enabled = state.subScreen != null && state.prefs.groupName != null) {
                    viewModel.closeSubScreen()
                }

                val showPicker = state.prefs.groupName == null || state.subScreen == SubScreen.PICKER

                Box(modifier = Modifier.fillMaxSize()) {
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
                            (fadeIn(spring(stiffness = Spring.StiffnessMediumLow)) +
                                scaleIn(initialScale = 0.97f, animationSpec = spring(dampingRatio = 0.85f)))
                                .togetherWith(fadeOut())
                        },
                        label = "rootScreenTransition",
                    ) { target ->
                        when (target) {
                            "picker" -> PickerScreen(
                                state = state,
                                canGoBack = state.prefs.groupName != null,
                                onBack = { viewModel.closeSubScreen() },
                                onSelectFaculty = { viewModel.setPickerFaculty(it) },
                                onQueryChange = { viewModel.setPickerQuery(it) },
                                onPickGroup = { viewModel.pickGroupAndConfirmIfNoLang(it) },
                                onPickLang = { viewModel.selectPickerLang(it) },
                                onConfirm = { viewModel.confirmPicker() },
                                onToggleHoliday = { key, collapsed -> viewModel.toggleHolidayBannerCollapsed(key, collapsed) },
                                onSnowflakeTap = {
                                    viewModel.discoverUnic("winter-snowflake", "Юник «Зимняя снежинка» найден! Пусть зима будет уютной.")
                                },
                                onSemesterTap = {
                                    viewModel.discoverUnic("semester-insider", "Юник «Секрет семестра» найден! План семестра под контролем.")
                                },
                            )

                            "calls" -> CallsScreen(
                                state = state,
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
                                onToggleHoliday = { key, collapsed -> viewModel.toggleHolidayBannerCollapsed(key, collapsed) },
                                onSnowflakeTap = {
                                    viewModel.discoverUnic("winter-supernova", "Юник «Сверхновая снежинка» вспыхнул над расписанием!")
                                },
                                onBrandTap = {
                                    viewModel.discoverUnic("winter-snowflake", "Юник «Зимняя снежинка» найден! Пусть пары проходят легко.")
                                },
                            )

                            MainTab.EXAMS -> SessionScreen(
                                state = state,
                                onSetFilter = { viewModel.setSessionFilter(it) },
                                onTeacherClick = { k, l -> viewModel.openTeacher(k, l) },
                                onToggleHoliday = { key, collapsed -> viewModel.toggleHolidayBannerCollapsed(key, collapsed) },
                                onSnowflakeTap = {
                                    viewModel.discoverUnic("winter-snowflake", "Юник «Зимняя снежинка» найден! Удачи на зачётах и экзаменах.")
                                },
                            )

                            MainTab.PROFILE -> ProfileSettingsScreen(
                                state = state,
                                onOpenPicker = { viewModel.openSubScreen(SubScreen.PICKER) },
                                onSetLanguage = { viewModel.setLanguage(it) },
                                onOpenOverridesList = { viewModel.openOverridesList(true) },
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
                                onDiscoverProfileStar = {
                                    viewModel.discoverUnic("profile-star", "Юник «Звезда профиля» открыт!")
                                },
                            )
                        }
                    }

                    // Floating Native Glass TabBar
                    AnimatedVisibility(
                        visible = !showPicker && state.subScreen == null,
                        enter = slideInVertically(spring(dampingRatio = 0.78f)) { it } + fadeIn(),
                        exit = slideOutVertically { it } + fadeOut(),
                        modifier = Modifier.align(Alignment.BottomCenter),
                    ) {
                        FloatingGlassTabBar(
                            selectedTab = state.activeTab,
                            onSelect = { viewModel.selectTab(it) },
                        )
                    }

                    // Particle burst & Toast overlay when discovering a Unic
                    UnicBurstOverlay(burstKey = state.burstKey)

                    AnimatedVisibility(
                        visible = state.toastMessage != null,
                        enter = slideInVertically(spring(dampingRatio = 0.72f)) { -it } + fadeIn(),
                        exit = slideOutVertically { -it } + fadeOut(),
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .statusBarsPadding()
                            .padding(top = 12.dp, start = 16.dp, end = 16.dp),
                    ) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = c.surfaceStrong,
                            border = BorderStroke(1.dp, c.goldBorder),
                            shadowElevation = 12.dp,
                        ) {
                            Text(
                                text = "✦ ${state.toastMessage.orEmpty()}",
                                color = c.text,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                            )
                        }
                    }
                }

                // Bottom Sheets
                if (state.showCalendarSheet) {
                    CustomCalendarSheet(
                        data = state.data,
                        groupName = state.prefs.groupName,
                        langCode = state.prefs.langCode,
                        overrides = state.prefs.overrides,
                        selectedIso = state.selectedDate,
                        today = state.today,
                        onSelectDate = { viewModel.selectDate(it) },
                        onDismiss = { viewModel.openCalendar(false) },
                    )
                }

                val tKey = state.teacherSheetKey
                val tLabel = state.teacherSheetLabel
                if (tKey != null && tLabel != null) {
                    TeacherScheduleSheet(
                        data = state.data,
                        teacherKey = tKey,
                        teacherLabel = tLabel,
                        today = state.today,
                        nowMinutes = state.now.hour * 60 + state.now.minute,
                        onDismiss = { viewModel.closeTeacher() },
                    )
                }

                if (state.editSheetLesson != null || state.editSheetNewMode) {
                    LessonEditSheet(
                        lesson = state.editSheetLesson,
                        isNewMode = state.editSheetNewMode,
                        selectedIso = state.selectedDate,
                        onSave = { subject, start, end, type, room, teacher, scope ->
                            viewModel.saveLessonOverride(subject, start, end, type, room, teacher, scope)
                        },
                        onHide = { scope -> viewModel.hideLesson(scope) },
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

                if (state.showCustomPaletteSheet) {
                    CustomPaletteSheet(
                        initial = state.prefs.customColors,
                        onSave = { viewModel.saveCustomColors(it) },
                        onDismiss = { viewModel.openCustomPaletteSheet(false) },
                    )
                }
            }
        }
    }
}
