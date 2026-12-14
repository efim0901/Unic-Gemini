package by.bteu.unic.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import by.bteu.unic.data.UnicRepository
import by.bteu.unic.data.UserPrefsSnapshot
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.UUID

data class UnicUiState(
    val loading: Boolean = true,
    val data: ScheduleData = ScheduleData(),
    val prefs: UserPrefsSnapshot = UserPrefsSnapshot(),
    val today: LocalDate = ScheduleEngine.minskNow().toLocalDate(),
    val now: LocalDateTime = ScheduleEngine.minskNow(),
    val selectedDate: String = ScheduleEngine.toIso(ScheduleEngine.minskNow().toLocalDate()),
    val viewMode: ScheduleViewMode = ScheduleViewMode.DAY,
    val activeTab: MainTab = MainTab.SCHEDULE,
    val subScreen: SubScreen? = null,
    val sessionFilter: SessionFilter = SessionFilter.ALL,
    val pickerFacultyCode: String = "FEU",
    val pickerGroupCandidate: String? = null,
    val pickerLangCandidate: String? = null,
    val pickerQuery: String = "",
    val toastMessage: String? = null,
    val burstKey: Long = 0L,
    val teacherSheetKey: String? = null,
    val teacherSheetLabel: String? = null,
    val editSheetLesson: LessonItem? = null,
    val editSheetNewMode: Boolean = false,
    val showOverridesListSheet: Boolean = false,
    val showCalendarSheet: Boolean = false,
    val showShortcutSheet: Boolean = false,
    val showCustomPaletteSheet: Boolean = false,
)

class UnicViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = UnicRepository(application)

    private val _state = MutableStateFlow(UnicUiState())
    val uiState: StateFlow<UnicUiState> = _state.asStateFlow()

    private val routeSequence = listOf("profile", "calls", "schedule", "exams", "profile")
    private var routeIndex = 0
    private var lastRouteAt = 0L

    init {
        viewModelScope.launch {
            val schedule = runCatching { repo.loadSchedule() }.getOrElse { ScheduleData() }
            val defaultFac = schedule.faculties.firstOrNull()?.code ?: "FEU"
            _state.update {
                it.copy(
                    loading = false,
                    data = schedule,
                    pickerFacultyCode = it.prefs.facultyCode ?: defaultFac,
                )
            }
        }

        viewModelScope.launch {
            repo.prefsFlow.collect { prefs ->
                _state.update { s ->
                    val resolvedFaculty = prefs.facultyCode
                        ?: s.data.faculties.firstOrNull { f -> prefs.groupName in f.groups }?.code
                        ?: s.pickerFacultyCode
                    s.copy(
                        prefs = prefs,
                        pickerFacultyCode = resolvedFaculty,
                        pickerGroupCandidate = s.pickerGroupCandidate ?: prefs.groupName,
                        pickerLangCandidate = s.pickerLangCandidate ?: prefs.langCode,
                    )
                }
            }
        }

        // Minute ticker for live academic hour progress bar
        viewModelScope.launch {
            while (true) {
                delay(20_000L)
                val now = ScheduleEngine.minskNow()
                _state.update { it.copy(now = now, today = now.toLocalDate()) }
            }
        }
    }

    fun selectTab(tab: MainTab) {
        _state.update { it.copy(activeTab = tab, subScreen = null) }
        val routeName = when (tab) {
            MainTab.SCHEDULE -> "schedule"
            MainTab.EXAMS -> "exams"
            MainTab.PROFILE -> "profile"
        }
        advanceExplorerRoute(routeName)
    }

    fun openSubScreen(screen: SubScreen) {
        _state.update { s ->
            if (screen == SubScreen.PICKER) {
                s.copy(
                    subScreen = SubScreen.PICKER,
                    pickerQuery = "",
                    pickerGroupCandidate = s.prefs.groupName,
                    pickerLangCandidate = s.prefs.langCode,
                )
            } else {
                s.copy(subScreen = screen)
            }
        }
        if (screen == SubScreen.CALLS) advanceExplorerRoute("calls")
    }

    fun closeSubScreen() {
        _state.update { it.copy(subScreen = null) }
    }

    fun setViewMode(mode: ScheduleViewMode) {
        _state.update { it.copy(viewMode = mode) }
    }

    fun selectDate(iso: String) {
        _state.update { it.copy(selectedDate = iso) }
    }

    fun shiftDay(delta: Long) {
        _state.update { s ->
            val current = ScheduleEngine.fromIso(s.selectedDate)
            val target = if (s.viewMode == ScheduleViewMode.WEEK) current.plusWeeks(delta) else current.plusDays(delta)
            s.copy(selectedDate = ScheduleEngine.toIso(target))
        }
    }

    fun jumpToday() {
        _state.update { s -> s.copy(selectedDate = ScheduleEngine.toIso(s.today)) }
    }

    fun jumpTomorrow() {
        _state.update { s -> s.copy(selectedDate = ScheduleEngine.toIso(s.today.plusDays(1))) }
    }

    fun openDayFromWeek(iso: String) {
        _state.update { it.copy(selectedDate = iso, viewMode = ScheduleViewMode.DAY) }
    }

    fun setSessionFilter(filter: SessionFilter) {
        _state.update { it.copy(sessionFilter = filter) }
    }

    // --- Picker ---
    fun setPickerFaculty(code: String) {
        _state.update { it.copy(pickerFacultyCode = code, pickerQuery = "") }
    }

    fun setPickerQuery(query: String) {
        _state.update { it.copy(pickerQuery = query) }
    }

    fun pickGroupAndConfirmIfNoLang(groupName: String) {
        val langs = ScheduleEngine.languagesOf(_state.value.data, groupName)
        if (langs.isEmpty()) {
            confirmPicker(groupName, null)
        } else {
            val currentLang = _state.value.pickerLangCandidate?.takeIf { code -> langs.any { it.first == code } }
                ?: langs.first().first
            _state.update { it.copy(pickerGroupCandidate = groupName, pickerLangCandidate = currentLang) }
        }
    }

    fun selectPickerLang(code: String) {
        _state.update { it.copy(pickerLangCandidate = code) }
    }

    fun confirmPicker(groupOverride: String? = null, langOverride: String? = null) {
        val s = _state.value
        val group = groupOverride ?: s.pickerGroupCandidate ?: return
        val fac = s.data.faculties.firstOrNull { group in it.groups }?.code ?: s.pickerFacultyCode
        val langs = ScheduleEngine.languagesOf(s.data, group)
        val lang = langOverride ?: if (langs.isEmpty()) null else s.pickerLangCandidate ?: langs.first().first
        viewModelScope.launch {
            repo.setGroup(fac, group, lang)
            _state.update { it.copy(subScreen = null, activeTab = MainTab.SCHEDULE) }
        }
    }

    fun setLanguage(langCode: String) {
        viewModelScope.launch { repo.setLanguage(langCode) }
    }

    // --- Theme & Preferences ---
    fun setAppearance(mode: AppearanceMode) {
        viewModelScope.launch { repo.setAppearance(mode) }
    }

    fun setPalette(palette: ThemePaletteId) {
        viewModelScope.launch { repo.setPalette(palette) }
    }

    fun saveCustomColors(colors: CustomThemeColors) {
        viewModelScope.launch { repo.saveCustomColors(colors) }
    }

    fun resetTheme() {
        viewModelScope.launch { repo.resetTheme() }
    }

    fun setDesignMode(mode: DesignMode) {
        viewModelScope.launch { repo.setDesignMode(mode) }
    }

    fun setHolidayMode(mode: HolidayMode) {
        viewModelScope.launch { repo.setHolidayMode(mode) }
    }

    fun toggleHolidayBannerCollapsed(dayKey: String, collapsed: Boolean) {
        viewModelScope.launch {
            repo.setHolidayCollapsedDay(if (collapsed) dayKey else "")
        }
    }

    // --- Sheets ---
    fun openCalendar(open: Boolean) = _state.update { it.copy(showCalendarSheet = open) }
    fun openTeacher(key: String, label: String) = _state.update { it.copy(teacherSheetKey = key, teacherSheetLabel = label) }
    fun closeTeacher() = _state.update { it.copy(teacherSheetKey = null, teacherSheetLabel = null) }
    fun openOverridesList(open: Boolean) = _state.update { it.copy(showOverridesListSheet = open) }
    fun openShortcutSheet(open: Boolean) = _state.update { it.copy(showShortcutSheet = open) }
    fun openCustomPaletteSheet(open: Boolean) = _state.update { it.copy(showCustomPaletteSheet = open) }

    fun openEditLesson(lesson: LessonItem) {
        _state.update { it.copy(editSheetLesson = lesson, editSheetNewMode = false) }
    }

    fun openAddCustomLesson() {
        _state.update { it.copy(editSheetLesson = null, editSheetNewMode = true) }
    }

    fun closeEditLesson() {
        _state.update { it.copy(editSheetLesson = null, editSheetNewMode = false) }
    }

    fun saveLessonOverride(
        subject: String,
        start: String,
        end: String,
        type: String,
        room: String,
        teacher: String,
        scope: OverrideScope,
    ) {
        val s = _state.value
        val group = s.prefs.groupName ?: return
        val iso = s.selectedDate
        val dayRes = ScheduleEngine.scheduleFor(s.data, group, iso, s.prefs.langCode)
        val weekday = ScheduleEngine.isoWeekday(ScheduleEngine.fromIso(iso))
        val target = s.editSheetLesson
        val kind = if (s.editSheetNewMode || target?.custom == true) "add" else "edit"
        val id = target?.ovId ?: UUID.randomUUID().toString().replace("-", "").take(10)

        val item = PersonalOverride(
            id = id,
            group = group,
            kind = kind,
            scope = scope.name.lowercase(),
            date = if (scope == OverrideScope.DATE) iso else null,
            weekday = weekday,
            weekType = if (scope == OverrideScope.SERIES) dayRes.weekType else null,
            title = subject,
            key = if (kind == "add") null else target?.ovKey,
            fields = OverrideFields(
                pair = target?.pair,
                subject = subject.trim(),
                type = type.trim().ifBlank { null },
                room = room.trim().ifBlank { null },
                teacher = teacher.trim().ifBlank { null },
                start = start.trim(),
                end = end.trim(),
            ),
        )
        upsertOverride(item)
        closeEditLesson()
    }

    fun hideLesson(scope: OverrideScope) {
        val s = _state.value
        val group = s.prefs.groupName ?: return
        val target = s.editSheetLesson ?: return
        if (target.custom && target.ovId != null) {
            removeOverride(target.ovId)
            closeEditLesson()
            return
        }
        val iso = s.selectedDate
        val dayRes = ScheduleEngine.scheduleFor(s.data, group, iso, s.prefs.langCode)
        val weekday = ScheduleEngine.isoWeekday(ScheduleEngine.fromIso(iso))
        val id = UUID.randomUUID().toString().replace("-", "").take(10)
        val item = PersonalOverride(
            id = id,
            group = group,
            kind = "hide",
            scope = scope.name.lowercase(),
            date = if (scope == OverrideScope.DATE) iso else null,
            weekday = weekday,
            weekType = if (scope == OverrideScope.SERIES) dayRes.weekType else null,
            title = target.subject,
            key = target.ovKey,
        )
        upsertOverride(item)
        closeEditLesson()
    }

    private fun upsertOverride(item: PersonalOverride) {
        val list = _state.value.prefs.overrides.filterNot { other ->
            if (item.kind == "add") other.id == item.id
            else other.kind != "add" && other.group == item.group && other.key == item.key && other.scope == item.scope &&
                if (item.scope == "date") other.date == item.date
                else other.weekday == item.weekday && (item.scope != "series" || other.weekType == item.weekType)
        } + item
        viewModelScope.launch { repo.saveOverrides(list) }
    }

    fun removeOverride(id: String) {
        val list = _state.value.prefs.overrides.filterNot { it.id == id }
        viewModelScope.launch { repo.saveOverrides(list) }
    }

    fun clearGroupOverrides() {
        val group = _state.value.prefs.groupName ?: return
        val list = _state.value.prefs.overrides.filterNot { it.group == group }
        viewModelScope.launch { repo.saveOverrides(list) }
    }

    // --- Feedback ---
    suspend fun submitFeedback(topic: String, text: String, contact: String?): Result<Unit> {
        return repo.submitFeedback(
            baseUrl = "https://ais-pre-oooosffeiwjtw36auznecx-246786436003.europe-west2.run.app",
            topic = topic,
            text = text,
            contact = contact,
            groupName = _state.value.prefs.groupName,
        )
    }

    // --- Easter Eggs ("Юники") ---
    fun discoverUnic(id: String, toastText: String) {
        val current = _state.value.prefs.foundUnics
        if (id in current) return
        val updated = current + id
        viewModelScope.launch {
            repo.saveFoundUnics(updated)
            _state.update { it.copy(toastMessage = toastText, burstKey = System.currentTimeMillis()) }
            delay(2800)
            _state.update { if (it.toastMessage == toastText) it.copy(toastMessage = null) else it }
        }
    }

    private fun advanceExplorerRoute(name: String) {
        val now = System.currentTimeMillis()
        if (lastRouteAt != 0L && now - lastRouteAt > 8000L) routeIndex = 0
        lastRouteAt = now
        routeIndex = when {
            name == routeSequence[routeIndex] -> routeIndex + 1
            name == routeSequence[0] -> 1
            else -> 0
        }
        if (routeIndex >= routeSequence.size) {
            routeIndex = 0
            lastRouteAt = 0L
            discoverUnic("explorer-route", "Юник «Маршрут исследователя» открыт. Ты знаешь это приложение почти наизусть.")
        }
    }
}
