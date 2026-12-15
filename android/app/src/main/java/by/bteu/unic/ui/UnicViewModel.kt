package by.bteu.unic.ui

import android.app.Application
import androidx.compose.runtime.Immutable
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import by.bteu.unic.data.UnicRepository
import by.bteu.unic.data.UserPrefsSnapshot
import by.bteu.unic.domain.ScheduleEngine
import by.bteu.unic.model.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.util.UUID

@Immutable
data class ClockState(
    val now: LocalDateTime = ScheduleEngine.minskNow(),
    val today: LocalDate = ScheduleEngine.minskNow().toLocalDate(),
)

@Immutable
data class UnicUiState(
    val loading: Boolean = true,
    val data: ScheduleData = ScheduleData(),
    val prefs: UserPrefsSnapshot = UserPrefsSnapshot(),
    val selectedDate: String = ScheduleEngine.toIso(ScheduleEngine.minskNow().toLocalDate()),
    val dateDirection: Int = 1,
    val viewMode: ScheduleViewMode = ScheduleViewMode.DAY,
    val activeTab: MainTab = MainTab.SCHEDULE,
    val subScreen: SubScreen? = null,
    val sessionFilter: SessionFilter = SessionFilter.ALL,
    val pickerFacultyCode: String = "FEU",
    val pickerGroupCandidate: String? = null,
    val pickerLangCandidate: String? = null,
    val pickerQuery: String = "",
    val toastMessage: String? = null,
    val toastIsUnic: Boolean = false,
    val burstKey: Long = 0L,
    val burstXRatio: Float = 0.5f,
    val burstYRatio: Float = 0.24f,
    val teacherSheetKey: String? = null,
    val teacherSheetLabel: String? = null,
    val teacherDays: List<TeacherDaySchedule> = emptyList(),
    val teacherLoading: Boolean = false,
    val editSheetLesson: LessonItem? = null,
    val editSheetNewMode: Boolean = false,
    val showOverridesListSheet: Boolean = false,
    val showCalendarSheet: Boolean = false,
    val calendarMonth: YearMonth = YearMonth.now(),
    val calendarMarks: Map<String, CalendarDayMark> = emptyMap(),
    val showShortcutSheet: Boolean = false,
    val showCustomPaletteSheet: Boolean = false,
    val highlightedSlotStart: String? = null,
    val scheduleSyncing: Boolean = false,
    val scheduleSyncError: String? = null,
    val scheduleStaleWarning: Boolean = false,
)

class UnicViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = UnicRepository(application)

    private val _clockState = MutableStateFlow(
        ScheduleEngine.minskNow().let { ClockState(now = it, today = it.toLocalDate()) }
    )
    val clockState: StateFlow<ClockState> = _clockState.asStateFlow()

    private val _state = MutableStateFlow(
        ScheduleEngine.minskNow().let { now ->
            val d = now.toLocalDate()
            UnicUiState(
                selectedDate = ScheduleEngine.toIso(d),
                calendarMonth = YearMonth.of(d.year, d.monthValue),
            )
        }
    )
    val uiState: StateFlow<UnicUiState> = _state.asStateFlow()

    private val routeSequence = listOf("profile", "calls", "schedule", "exams", "profile")
    private var routeIndex = 0
    private var lastRouteAt = 0L

    private var crystalTapCount = 0
    private var lastCrystalTapAt = 0L
    private var lastTapXRatio = 0.5f
    private var lastTapYRatio = 0.24f

    private var teacherJob: Job? = null
    private var calendarJob: Job? = null
    private var toastJob: Job? = null
    private var highlightJob: Job? = null
    private var syncJob: Job? = null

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
            refreshCalendarMarks()
            syncScheduleNow(quiet = true)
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
                if (_state.value.showCalendarSheet) refreshCalendarMarks()
            }
        }

        // Minute-gated clock ticker: only updates clockState when minute or day changes
        viewModelScope.launch {
            while (true) {
                delay(15_000L)
                refreshClock()
            }
        }
    }

    fun syncScheduleNow(quiet: Boolean = false) {
        syncJob?.cancel()
        syncJob = viewModelScope.launch {
            if (!quiet) _state.update { it.copy(scheduleSyncing = true, scheduleSyncError = null) }
            val result = repo.syncRemoteSchedule()
            result.onSuccess { updated ->
                _state.update {
                    it.copy(
                        data = updated,
                        scheduleSyncing = false,
                        scheduleSyncError = null,
                        scheduleStaleWarning = false,
                    )
                }
                refreshCalendarMarks()
                if (!quiet) showToast("База расписания обновлена")
            }.onFailure { error ->
                _state.update {
                    it.copy(
                        scheduleSyncing = false,
                        scheduleSyncError = error.message,
                        scheduleStaleWarning = true,
                    )
                }
                if (!quiet) showToast("Синхронизация не удалась (офлайн-режим)")
            }
        }
    }

    fun refreshClock() {
        val now = ScheduleEngine.minskNow()
        val cur = _clockState.value.now
        if (now.minute != cur.minute || now.hour != cur.hour || now.toLocalDate() != _clockState.value.today) {
            _clockState.value = ClockState(now = now, today = now.toLocalDate())
        }
    }

    fun recordTapRatio(xRatio: Float, yRatio: Float) {
        lastTapXRatio = xRatio.coerceIn(0.08f, 0.92f)
        lastTapYRatio = yRatio.coerceIn(0.08f, 0.88f)
    }

    fun showToast(message: String, isUnic: Boolean = false) {
        toastJob?.cancel()
        toastJob = viewModelScope.launch {
            _state.update {
                it.copy(
                    toastMessage = message,
                    toastIsUnic = isUnic,
                    burstKey = if (isUnic) System.currentTimeMillis() else it.burstKey,
                    burstXRatio = lastTapXRatio,
                    burstYRatio = lastTapYRatio,
                )
            }
            delay(2800)
            _state.update { if (it.toastMessage == message) it.copy(toastMessage = null, toastIsUnic = false) else it }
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
        val validDate = ScheduleEngine.parseIsoOrNull(iso) ?: return
        val validIso = ScheduleEngine.toIso(validDate)
        _state.update { s ->
            val dir = if (validIso >= s.selectedDate) 1 else -1
            s.copy(selectedDate = validIso, dateDirection = dir)
        }
    }

    fun shiftDay(delta: Long) {
        _state.update { s ->
            val current = ScheduleEngine.fromIso(s.selectedDate)
            val target = if (s.viewMode == ScheduleViewMode.WEEK) current.plusWeeks(delta) else current.plusDays(delta)
            s.copy(
                selectedDate = ScheduleEngine.toIso(target),
                dateDirection = if (delta >= 0) 1 else -1,
            )
        }
    }

    fun jumpToday() {
        val today = _clockState.value.today
        val targetIso = ScheduleEngine.toIso(today)
        _state.update { s ->
            val dir = if (targetIso >= s.selectedDate) 1 else -1
            s.copy(selectedDate = targetIso, dateDirection = dir)
        }
    }

    fun jumpTomorrow() {
        val tomorrow = _clockState.value.today.plusDays(1)
        val targetIso = ScheduleEngine.toIso(tomorrow)
        _state.update { s ->
            val dir = if (targetIso >= s.selectedDate) 1 else -1
            s.copy(selectedDate = targetIso, dateDirection = dir)
        }
    }

    fun openDayFromWeek(iso: String) {
        val validIso = ScheduleEngine.parseIsoOrNull(iso)?.let { ScheduleEngine.toIso(it) } ?: iso
        _state.update { it.copy(selectedDate = validIso, viewMode = ScheduleViewMode.DAY, dateDirection = 1) }
    }

    fun triggerSlotHighlight(start: String) {
        highlightJob?.cancel()
        highlightJob = viewModelScope.launch {
            _state.update { it.copy(highlightedSlotStart = start) }
            delay(1300)
            _state.update { if (it.highlightedSlotStart == start) it.copy(highlightedSlotStart = null) else it }
        }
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
            _state.update {
                it.copy(
                    pickerGroupCandidate = groupName,
                    pickerLangCandidate = currentLang,
                )
            }
        }
    }

    fun selectPickerLang(code: String?) {
        _state.update { it.copy(pickerLangCandidate = code) }
    }

    fun confirmPicker(groupOverride: String? = null, langOverride: String? = null) {
        val s = _state.value
        val group = groupOverride ?: s.pickerGroupCandidate ?: return
        val fac = s.data.faculties.firstOrNull { group in it.groups }?.code ?: s.pickerFacultyCode
        val langs = ScheduleEngine.languagesOf(s.data, group)
        val lang = when {
            groupOverride != null -> langOverride
            langs.isEmpty() -> null
            else -> s.pickerLangCandidate?.takeIf { code -> langs.any { it.first == code } }
        }
        viewModelScope.launch {
            repo.setGroup(fac, group, lang)
            _state.update {
                it.copy(
                    subScreen = null,
                    activeTab = MainTab.SCHEDULE,
                    pickerGroupCandidate = group,
                    pickerLangCandidate = lang,
                )
            }
        }
    }

    fun setLanguage(langCode: String?) {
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

    // --- Calendar Sheet (Async Precomputation) ---
    fun openCalendar(open: Boolean) {
        if (open) {
            val selected = ScheduleEngine.fromIso(_state.value.selectedDate)
            _state.update {
                it.copy(
                    showCalendarSheet = true,
                    calendarMonth = YearMonth.of(selected.year, selected.monthValue),
                )
            }
            refreshCalendarMarks()
        } else {
            _state.update { it.copy(showCalendarSheet = false) }
        }
    }

    fun shiftCalendarMonth(delta: Long) {
        _state.update { s -> s.copy(calendarMonth = s.calendarMonth.plusMonths(delta)) }
        refreshCalendarMarks()
    }

    fun resetCalendarToToday() {
        val t = _clockState.value.today
        _state.update { it.copy(calendarMonth = YearMonth.of(t.year, t.monthValue)) }
        refreshCalendarMarks()
    }

    private fun refreshCalendarMarks() {
        calendarJob?.cancel()
        val s = _state.value
        val month = s.calendarMonth
        val group = s.prefs.groupName
        val lang = s.prefs.langCode
        val overrides = s.prefs.overrides
        val data = s.data
        if (data.groups.isEmpty() || group == null) return
        calendarJob = viewModelScope.launch {
            val marks = withContext(Dispatchers.Default) {
                ScheduleEngine.computeMonthMarks(data, group, lang, overrides, month)
            }
            _state.update { it.copy(calendarMarks = marks) }
        }
    }

    // --- Teacher Sheet (Async Lookup) ---
    fun openTeacher(key: String, label: String) {
        teacherJob?.cancel()
        val data = _state.value.data
        val todayIso = ScheduleEngine.toIso(_clockState.value.today)
        _state.update {
            it.copy(
                teacherSheetKey = key,
                teacherSheetLabel = label,
                teacherLoading = true,
                teacherDays = emptyList(),
            )
        }
        teacherJob = viewModelScope.launch {
            val days = withContext(Dispatchers.Default) {
                ScheduleEngine.teacherRange(data, key, todayIso, days = 7).filter { it.items.isNotEmpty() }
            }
            _state.update { it.copy(teacherDays = days, teacherLoading = false) }
        }
    }

    fun closeTeacher() {
        teacherJob?.cancel()
        _state.update { it.copy(teacherSheetKey = null, teacherSheetLabel = null, teacherLoading = false, teacherDays = emptyList()) }
    }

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
                type = type.trim(),
                room = room.trim(),
                teacher = teacher.trim(),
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

    fun resetLessonOverride(ovId: String) {
        removeOverride(ovId)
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
            baseUrl = "https://unic.firws.workers.dev",
            topic = topic,
            text = text,
            contact = contact,
            groupName = _state.value.prefs.groupName,
            langCode = _state.value.prefs.langCode,
        )
    }

    // --- Easter Eggs ("Юники") ---
    fun handleWinterCrystalTap() {
        val nowMs = System.currentTimeMillis()
        crystalTapCount = if (nowMs - lastCrystalTapAt <= 1500L) crystalTapCount + 1 else 1
        lastCrystalTapAt = nowMs

        if ("winter-snowflake" !in _state.value.prefs.foundUnics) {
            discoverUnic("winter-snowflake", "Юник «Зимняя снежинка» найден! Пусть зима будет уютной.")
        }
        if (crystalTapCount >= 3) {
            crystalTapCount = 0
            discoverUnic("winter-supernova", "Юник «Сверхновая снежинка» вспыхнул над расписанием!")
        }
    }

    fun discoverUnic(id: String, toastText: String) {
        val current = _state.value.prefs.foundUnics
        if (id in current) return
        val updated = current + id
        viewModelScope.launch { repo.saveFoundUnics(updated) }
        showToast(toastText, isUnic = true)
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
