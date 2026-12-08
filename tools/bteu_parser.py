"""
Парсер стабильного расписания занятий БТЭУ ПК (bteu.by).

Читает исходные книги .xls/.xlsx (BIFF/OpenXML) и превращает их в
нормализованную структуру:

    {
      "Р-11": {
        "над чертой": {1: [lesson, ...], ..., 6: [...]},
        "под чертой": {1: [...], ..., 6: [...]}
      },
      ...
    }

Структура исходного файла
-------------------------
* строка-шапка содержит «Дни» и «Время», начиная с 3-й колонки идут группы;
* строки после шапки: [день | время | <содержимое группы>];
* пара занимает два временных слота (например 9.00-9.45 и 9.50-10.35);
* внутри одной пары содержимое может делиться длинным тире: верхняя часть —
  неделя «над чертой», нижняя — «под чертой»;
* если разделителя нет, пара одинаковая в обеих неделях;
* содержимое может содержать дату-«якорь» вида «с 21.09.26» — она означает,
  что вариант действует начиная с этой даты.

Отличие от старой версии парсера: содержимое ячейки разбивается на
варианты по датам-якорям, а не склеивается в одну строку. Именно из-за склейки
в поле «преподаватель» попадал текст следующего варианта
(«доц.Рощина Е.В. с 12.11.26 Основы здорового … доц.Рощина Е.В.»).
"""

import io
import os
import re
from typing import Any, Dict, List, Optional, Tuple

try:
    import xlrd
except ModuleNotFoundError:  # pragma: no cover - зависит от окружения
    xlrd = None

try:
    import openpyxl
except ModuleNotFoundError:  # pragma: no cover - зависит от окружения
    openpyxl = None

# Константы расписания

DAY_TITLES = {
    1: "Понедельник",
    2: "Вторник",
    3: "Среда",
    4: "Четверг",
    5: "Пятница",
    6: "Суббота",
}

DAYS_MAP = {name.upper(): num for num, name in DAY_TITLES.items()}

# (номер пары, начало первого слота, начало, конец)
PAIR_SLOTS = [
    (1, "9.00", "09:00", "10:35"),
    (2, "10.50", "10:50", "12:25"),
    (3, "12.55", "12:55", "14:30"),
    (4, "14.40", "14:40", "16:15"),
    (5, "16.25", "16:25", "18:00"),
    (6, "18.30", "18:30", "20:05"),
    (7, "20.15", "20:15", "21:50"),
]

CALLS = [
    {"pair": 1, "start": "09:00", "end": "10:35", "break": "15 мин"},
    {"pair": 2, "start": "10:50", "end": "12:25", "break": "30 мин"},
    {"pair": 3, "start": "12:55", "end": "14:30", "break": "10 мин"},
    {"pair": 4, "start": "14:40", "end": "16:15", "break": "10 мин"},
    {"pair": 5, "start": "16:25", "end": "18:00", "break": "30 мин"},
    {"pair": 6, "start": "18:30", "end": "20:05", "break": "10 мин"},
    {"pair": 7, "start": "20:15", "end": "21:50", "break": "—"},
]

FOOTER_MARKERS = ("специалист", "расписание составила", "учебно-методическ")

SEPARATOR_CHARS = set("—–-")

# «с 21.09.26», «с 21.9.2026»
DATE_ANCHOR_RE = re.compile(r"\bс\s+(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b", re.IGNORECASE)

# Аудитория в начале фрагмента: «1-22», «1- 2», «3-32,3-37», «1-38,1-39а»,
# «М.А.З», «Б.а.з»; слэш разделяет аудитории разных подгрупп: «1-28/2- 3».
ROOM_ATOM = r"(?:\d{1,2}\s*-\s*\d{1,3}[а-яё]?|[Мм]\.\s?[Аа]\.\s?[Зз]\.?|[Бб]\.\s?[аА]\.\s?[зЗ]\.?)"
ROOM_LIST = rf"{ROOM_ATOM}(?:\s*[,;]\s*{ROOM_ATOM})*"
# Пометка места после номера аудитории: «3-6 Б.А.З»
ROOM_SUFFIX = r"(?:\s+(?:[Бб]\.\s?[Аа]\.\s?[Зз]|[Мм]\.\s?[Аа]\.\s?[Зз])\.?)?"
ROOM_RE = re.compile(rf"^({ROOM_LIST}(?:\s*/\s*{ROOM_LIST})*{ROOM_SUFFIX})(?=\s|$)")

# Подгруппа: «1/я подгр.», «2/я подг.»
SUBGROUP_RE = re.compile(r"(\d)\s*/\s*я\s+подг(?:р)?\.?", re.IGNORECASE)

# Обращения к преподавателям, включая опечатки в исходниках:
# «пр-стАдасенко», «ст.'пр.Грибовская», «ст. пр.Дежкунова», «пр.Шверда»
TEACHER_TOKEN = r"(?:пр\.?-?\s?ст\.?|ст\.?\s?пр\.?|доц\.?|проф\.?|асс\.?|пр\.?|ст\.?)"
TEACHER_RE = re.compile(
    TEACHER_TOKEN + r"[.\s'’\"]*" + r"[А-ЯЁA-Z][А-Яа-яЁёA-Za-z\-]+"
)

# Хвосты, случайно попавшие в предмет перед преподавателем
SUBJECT_TAIL_RE = re.compile(r"(?:\s+(?:ст|пр|доц|проф|асс)\.?)$", re.IGNORECASE)

PHYS_CULTURE = "физическ"

ACRONYMS = {
    "БТЭУ", "ПК", "СНГ", "РФ", "СССР", "ВОВ", "ИТ", "ПО", "АСУ", "БД", "СУБД",
    "ИС", "КИТ", "ООП", "WEB", "IT", "1С", "IOT", "HR",
}


def _clean_spaces(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _has_letters(text: str) -> bool:
    return bool(re.search(r"[А-Яа-яЁёA-Za-z]", text or ""))


def normalize_group_name(raw: str) -> str:
    """'А -21,Л-21' -> 'А-21,Л-21'; 'Р -11' -> 'Р-11'."""
    text = _clean_spaces(raw).replace(" ", "")
    text = text.replace("—", "-").replace("–", "-")
    return text.strip(" ,;")


def split_group_names(group: str) -> List[str]:
    return [g for g in (p.strip() for p in group.split(",")) if g]


def course_of(group: str) -> int:
    digits = [c for c in group if c.isdigit()]
    return int(digits[0]) if digits else 1


def iso_from_anchor(day: str, month: str, year: str) -> str:
    year = year if len(year) == 4 else "20" + year
    return f"{year}-{int(month):02d}-{int(day):02d}"


def normalize_subject(text: str) -> str:
    """«ИСТОРИЯ БЕЛОРУССКОЙ ГОСУДАРСТВЕННОСТИ» -> «История белорусской государственности».

    В исходных файлах ЗАГЛАВНЫМИ набраны лекции; регистр дублирует тип занятия,
    поэтому для интерфейса приводим всё к нормальному виду, сохраняя аббревиатуры.
    """
    text = _clean_spaces(text)
    text = text.strip(" ,-–—;:'\"«»‘’")
    text = SUBJECT_TAIL_RE.sub("", text).strip(" ,-–—;:")
    text = re.sub(r"\s*'\s*", " ", text)
    text = _clean_spaces(text).strip(" ,-–—;:'\"«»")
    if not text:
        return text
    letters = re.sub(r"[^А-Яа-яЁёA-Za-z]", "", text)
    if not letters or letters != letters.upper():
        return text

    words = []
    capitalize_next = True
    for word in text.split(" "):
        core = re.sub(r"[^А-Яа-яЁёA-Za-z0-9]", "", word).upper()
        if core in ACRONYMS or any(ch.isdigit() for ch in core):
            words.append(word)
        elif capitalize_next:
            words.append(word[:1].upper() + word[1:].lower())
        else:
            words.append(word.lower())
        capitalize_next = word.endswith(("(", "-", "/", ".", "«"))
    return " ".join(words)


def normalize_teacher(text: str) -> str:
    """«пр-стАдасенко А.И.» -> «пр.-ст. Адасенко А.И.»."""
    text = _clean_spaces(text).strip(" ,;'\"‘’")
    text = re.sub(r"ст\.?\s?пр\.?\s*", "ст.пр. ", text)
    text = re.sub(r"пр\.?\s?-?\s?ст\.?\s*", "пр.-ст. ", text)
    text = re.sub(r"доц\.?\s*", "доц. ", text)
    text = re.sub(r"проф\.?\s*", "проф. ", text)
    text = re.sub(r"асс\.?\s*", "асс. ", text)
    # «пр» и «ст» без точки не трогаем: иначе разбор «пр.-ст.» распадается на части
    text = re.sub(r"пр\.\s*(?!-?\s?ст\.)", "пр. ", text)
    text = re.sub(r"ст\.\s*(?!\s?пр\.)", "ст. ", text)
    return _clean_spaces(text).strip(" ,;")


def detect_type(subject: str) -> str:
    letters = re.sub(r"[^А-Яа-яЁёA-Za-z]", "", subject)
    upper = subject.upper()
    if "ИНФОРМАЦИОННЫЙ ЧАС" in upper:
        return "Информационный час"
    if letters and letters == letters.upper():
        return "Лекция"
    return "Практика"


def _extract_room(text: str) -> Tuple[Optional[str], str]:
    hall = re.match(r"^((?:Мал\.\s?)?Акт\.\s?Зал)(?=\s|$)", text)
    if hall:
        return re.sub(r"\s+", "", hall.group(1)), text[hall.end():].strip()
    match = ROOM_RE.match(text)
    if not match:
        return None, text
    room = re.sub(r"\s*-\s*", "-", match.group(1))
    room = re.sub(r"\s*([,;/])\s*", r"\1", room)
    return room, text[match.end():].strip()


def _extract_teacher(text: str) -> Tuple[Optional[str], str, Optional[str]]:
    """Возвращает (преподаватель, предмет, подгруппа)."""
    subgroup = None
    sub_match = SUBGROUP_RE.search(text)
    if sub_match:
        subgroup = f"{sub_match.group(1)} подгруппа"
        text = (text[: sub_match.start()] + " " + text[sub_match.end():]).strip()

    match = TEACHER_RE.search(text)
    if not match:
        return None, _clean_spaces(text), subgroup

    teacher = normalize_teacher(text[match.start():])
    subject = text[: match.start()]
    if not _has_letters(teacher):
        teacher = None
    return teacher or None, subject, subgroup


def parse_cell_text(text: str) -> List[Dict[str, Any]]:
    """Разбирает содержимое одной пары на варианты, разделённые датами-якорями."""
    text = _clean_spaces(text)
    if not text:
        return []

    chunks: List[Tuple[Optional[str], str]] = []
    anchors = list(DATE_ANCHOR_RE.finditer(text))
    if not anchors:
        chunks.append((None, text))
    else:
        chunks.append((None, text[: anchors[0].start()]))
        for index, match in enumerate(anchors):
            end = anchors[index + 1].start() if index + 1 < len(anchors) else len(text)
            chunks.append((iso_from_anchor(*match.groups()), text[match.end():end]))

    pending_room: Optional[str] = None
    items: List[Dict[str, Any]] = []

    for anchor, chunk in chunks:
        chunk = chunk.strip(" ,;-–—")
        if not chunk:
            continue
        room, rest = _extract_room(chunk)
        if room:
            pending_room = room
        if not _has_letters(rest):
            # фрагмент содержал только аудиторию/дату — это «голова» следующего варианта
            continue

        teacher, subject, subgroup = _extract_teacher(rest)
        # Тип занятия определяется по исходному регистру: в файлах лекции набраны ЗАГЛАВНЫМИ
        lesson_type = detect_type(subject)
        subject = normalize_subject(subject)
        if not subject:
            continue

        room_value = room or pending_room
        if not room_value and PHYS_CULTURE in subject.lower():
            room_value = "Спортзал"

        item: Dict[str, Any] = {
            "subject": subject,
            "type": lesson_type,
            "room": room_value,
            "teacher": teacher,
            "subgroup": subgroup,
        }
        if anchor:
            item["from"] = anchor
        items.append(item)

    return items


class _Rows(list):
    """Матрица строк листа. spans — ячейки, текст которых начинается с отступа:
    в таблице так записываются занятия, общие для нескольких групп (текст «растянут»
    поперёк колонок и на фото занимает обе колонки)."""

    spans: frozenset = frozenset()


# Отступ в символах, по которому текст считается растянутым поперёк колонок.
CENTERED_INDENT = 2


def _is_centered(raw: Any) -> bool:
    text = str(raw) if raw is not None else ""
    return bool(text.strip()) and len(text) - len(text.lstrip()) >= CENTERED_INDENT


def _read_rows(source: Any) -> List[List[str]]:
    """Читает .xls (xlrd) или .xlsx (openpyxl) в матрицу строк."""
    rows: _Rows = _Rows()
    spans = set()

    if xlrd is not None:
        try:
            book = xlrd.open_workbook(file_contents=source) if isinstance(source, bytes) else xlrd.open_workbook(source)
            sheet = None
            for name in book.sheet_names():
                if "расписание" in name.lower():
                    sheet = book.sheet_by_name(name)
                    break
            if sheet is None:
                sheet = book.sheet_by_index(0)
            for r in range(sheet.nrows):
                rows.append([_clean_spaces(str(sheet.cell_value(r, c))) for c in range(sheet.ncols)])
                for c in range(sheet.ncols):
                    if _is_centered(sheet.cell_value(r, c)):
                        spans.add((r, c))
            rows.spans = frozenset(spans)
            return rows
        except Exception:
            rows, spans = _Rows(), set()

    if openpyxl is None:
        raise ModuleNotFoundError(
            "Нужен пакет openpyxl; для чтения старых .xls также нужен xlrd. "
            "Установите: pip install -r tools/requirements.txt"
        )

    book = openpyxl.load_workbook(io.BytesIO(source) if isinstance(source, bytes) else source, data_only=True)
    sheet = book.active
    for r, row in enumerate(sheet.iter_rows(values_only=True)):
        rows.append([_clean_spaces(str(c)) if c is not None else "" for c in row])
        for c, raw in enumerate(row):
            if _is_centered(raw):
                spans.add((r, c))
    rows.spans = frozenset(spans)
    return rows


def _find_header(rows: List[List[str]]) -> int:
    for r, row in enumerate(rows):
        if any("Дни" in v for v in row) and any("Время" in v for v in row):
            return r
    return 11 if len(rows) > 11 else 0


def _is_separator_text(text: str) -> bool:
    compact = re.sub(r"\s+", "", text or "")
    return len(compact) >= 2 and set(compact) <= SEPARATOR_CHARS


def _expand_shared_cells(
    rows: List[List[str]],
    spans: frozenset,
    header_row: int,
    group_cols: set,
) -> List[List[str]]:
    """Копирует общие занятия и общие линии «над/под чертой» в соседнюю колонку группы.

    В таблице общая для двух групп лекция (или линия разделения недель) записана один раз
    в колонку первой группы и растянута на пустую колонку второй. Такие ячейки — с отступом
    слева (см. spans). Пока растянутый текст идёт подряд, он относится к обеим группам.
    Ячейки с собственным содержимым группы не трогаются.
    """
    grid = [list(row) for row in rows]
    for left in sorted(group_cols):
        right = left + 1
        if right not in group_cols:
            continue
        carry = False  # текущий растянутый блок продолжается на следующих строках
        for r in range(header_row + 1, len(rows)):
            row = rows[r]
            day_cell = row[0] if len(row) > 0 else ""
            time_cell = row[1] if len(row) > 1 else ""
            if day_cell in DAYS_MAP or any(start in time_cell for _, start, _, _ in PAIR_SLOTS):
                carry = False
            text = row[left] if len(row) > left else ""
            other = row[right] if len(row) > right else ""
            if not text or other:
                carry = False
                continue
            spanning = (r, left) in spans
            if _is_separator_text(text):
                if spanning:
                    grid[r][right] = text
                carry = False
            elif spanning:
                grid[r][right] = text
                carry = True
            elif carry:
                grid[r][right] = text
            else:
                carry = False
    return grid


EXAM_GROUP_RE = re.compile(r"^[А-ЯЁA-Za-zа-яё]{1,3}\s*-\s*\d{2}[а-яёА-ЯЁ]?\s*$")
EXAM_DATE_TEXT_RE = re.compile(r"^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$")
EXAM_DATE_ISO_RE = re.compile(r"^\s*(\d{4})-(\d{2})-(\d{2})(?:[ T]\d{2}:\d{2}(?::\d{2})?)?\s*$")
EXAM_TIME_RE = re.compile(r"^\s*(\d{1,2})[.:](\d{2})\s*$")
EXAM_ROOM_RE = re.compile(r"^\s*\d{1,2}\s*-\s*\d{1,3}[а-яa-z]?\s*$")


def exam_header_row(rows: List[List[str]]) -> Optional[int]:
    """График зачётов: шапка таблицы «Учебная дисциплина | Дата | Время | Аудитория | Преподаватель»."""
    for index, row in enumerate(rows[:40]):
        joined = " ".join(row).lower()
        if "учебная дисциплина" in joined and "дата" in joined and "аудитория" in joined:
            return index
    return None


def parse_exam_date(text: str) -> Optional[str]:
    """Дата зачёта в трёх видах: «09.11.2026», «2026-12-05 00:00:00» и числовая дата Excel («46361.0»)."""
    value = (text or "").strip()
    if not value:
        return None
    match = EXAM_DATE_TEXT_RE.match(value)
    if match:
        day, month, year = (int(x) for x in match.groups())
    else:
        match = EXAM_DATE_ISO_RE.match(value)
        if match:
            year, month, day = (int(x) for x in match.groups())
        elif re.fullmatch(r"\d{5}(?:\.0+)?", value) and 40000 <= float(value) <= 60000:
            from datetime import date, timedelta
            moment = date(1899, 12, 30) + timedelta(days=int(float(value)))
            year, month, day = moment.year, moment.month, moment.day
        else:
            return None
    try:
        from datetime import date
        return date(year, month, day).isoformat()
    except ValueError:
        return None


def _exam_type(subject: str, remark: str) -> str:
    low = subject.lower()
    if low.startswith("консультац"):
        return "Консультация"
    if low.startswith("защита курсов"):
        return "Защита курсовой"
    if "дифференц" in remark.lower() or "диф" in remark.lower():
        return "Диф. зачёт"
    return "Зачёт"


def _exam_teachers(chunks: List[str]) -> str:
    seen: List[str] = []
    for chunk in chunks:
        for part in re.split(r"\s*,\s*", chunk.replace(";", ",")):
            name = normalize_teacher(part)
            if re.search(r"[А-ЯЁ]\.[А-ЯЁ]$", name):
                name += "."
            if name and name not in seen:
                seen.append(name)
    return ", ".join(seen)


def parse_exam_sheet(rows: List[List[str]], header_row: int) -> Dict[str, Dict[str, Any]]:
    """График сдачи зачётов и защиты курсовых: события на конкретную дату по каждой группе.
    Название, аудитории и преподаватели переносятся на следующие строки: их собираем в одно событие."""
    result: Dict[str, Dict[str, Any]] = {}
    group_name: Optional[str] = None
    current: Optional[Dict[str, Any]] = None

    def close() -> None:
        nonlocal current
        if current and group_name:
            subject = _clean_spaces(" ".join(current["subject"]))
            exam: Dict[str, Any] = {
                "date": current["date"],
                "start": current["start"],
                "subject": subject,
                "type": _exam_type(subject, " ".join(current["remark"])),
            }
            rooms = list(dict.fromkeys(current["rooms"]))
            if rooms:
                exam["room"] = ", ".join(rooms)
            teachers = _exam_teachers(current["teachers"])
            if teachers:
                exam["teacher"] = teachers
            result[group_name]["exams"].append(exam)
        current = None

    for row in rows[header_row + 1 :]:
        cells = [(_clean_spaces(str(row[i])) if len(row) > i and row[i] is not None else "") for i in range(6)]
        number, subject, date_text, time_text, room, teacher = cells
        first = cells[0]
        if any(marker in " ".join(cells).lower() for marker in FOOTER_MARKERS):
            break
        if first and not subject and not date_text and not time_text and EXAM_GROUP_RE.match(first):
            close()
            group_name = re.sub(r"\s+", "", first)
            empty = {d: [] for d in range(1, 7)}
            result.setdefault(group_name, {"над чертой": dict(empty), "под чертой": dict(empty), "exams": []})
            continue
        if group_name is None:
            continue

        exam_date = parse_exam_date(str(row[2]) if len(row) > 2 and row[2] is not None else "")
        if exam_date:
            close()
            time_match = EXAM_TIME_RE.match(time_text)
            if not time_match:
                continue
            current = {
                "date": exam_date,
                "start": f"{int(time_match.group(1)):02d}:{time_match.group(2)}",
                "subject": [subject] if subject else [],
                "remark": [],
                "rooms": [],
                "teachers": [],
            }
        elif current is None:
            continue
        else:
            # продолжение: вторая часть названия или пометка про вид зачёта
            if subject:
                if re.search(r"за[чч]ет|зач[её]т", subject.lower()) and "защита" not in " ".join(current["subject"]).lower():
                    current["remark"].append(subject)
                else:
                    current["subject"].append(subject)

        if room and EXAM_ROOM_RE.match(room):
            current["rooms"].append(re.sub(r"\s*-\s*", "-", room.strip()))
        if teacher:
            current["teachers"].append(teacher)
    close()
    return result


SESSION_DATE_RE = re.compile(r"^\s*(\d{2})\.(\d{2})\.(\d{4})\s*$")
SESSION_SPAN_RE = re.compile(r"(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})")
SESSION_START_RE = re.compile(r"^\s*(\d{1,2})[.:](\d{2})\s*$")
TEACHER_START_RE = re.compile(r"^\s*(доц\.|ст\.\s?пр\.|пр\.-ст\.|пр\.|проф\.|асс\.|зав\.)", re.IGNORECASE)
ACADEMIC_HOUR_MINUTES = 45

# Расписание по выполнению учебного плана — разовые изменения для дневных групп.
# В книгах повторяются таблицы вида «Дни | Время | Группа», а одна пара
# обычно занимает две строки по 45 минут с пяти минутами между ними.
CURRICULUM_FILE_RE = re.compile(r"raspisanie-po-vyp\.uch\.plana", re.IGNORECASE)
CURRICULUM_DATE_RE = re.compile(r"^\s*['’]?\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$")
CURRICULUM_TIME_RE = re.compile(
    r"^\s*['’]?\s*(\d{1,2})[.:](\d{2})"
    r"(?:\s*[-–—]\s*(\d{1,2})[.:](\d{2}))?\s*$"
)


def _clock(hours: str, minutes: str) -> str:
    return f"{int(hours):02d}:{minutes}"


def _plus_minutes(clock: str, minutes: int) -> str:
    h, m = (int(x) for x in clock.split(":"))
    total = h * 60 + m + minutes
    return f"{total // 60 % 24:02d}:{total % 60:02d}"


def _clock_minutes(clock: str) -> int:
    hours, minutes = (int(value) for value in clock.split(":"))
    return hours * 60 + minutes


def _merge_curriculum_content(last: Dict[str, Any], content: str) -> None:
    """Добавляет к начатой паре перенесённую строку предмета или преподавателя."""
    content = _clean_spaces(content)
    if not content:
        return

    # Тип пары определяется регистром названия (ЗАГЛАВНЫМИ — лекция), поэтому склеиваем
    # исходный текст ячейки, а не уже нормализованное название: иначе заглавный хвост
    # («...ВТОРОЙ МИРОВОЙ ВОЙНЫ)») даёт смешанный регистр и лекция превращается в практику.
    raw = last.get("_raw")
    if raw is not None:
        raw = f"{raw} {content}"
        last["_raw"] = raw

    if TEACHER_START_RE.match(content):
        teacher = normalize_teacher(content)
        current = last.get("teacher")
        teachers = [part.strip() for part in (current or "").split(",") if part.strip()]
        if teacher and teacher not in teachers:
            last["teacher"] = ", ".join(teachers + [teacher])
        return

    merged = parse_cell_text(f"{last.get('subject', '')} {content}")
    if len(merged) == 1:
        item = merged[0]
        for key in ("subject", "type", "room", "teacher", "subgroup"):
            if item.get(key):
                if key == "teacher" and last.get(key) and item[key] != last[key]:
                    current = [part.strip() for part in last[key].split(",") if part.strip()]
                    if item[key] not in current:
                        last[key] = ", ".join(current + [item[key]])
                else:
                    last[key] = item[key]
        # Название и тип — по исходному регистру ячейки, остальные поля не трогаем.
        if raw is not None:
            full = parse_cell_text(raw)
            if len(full) == 1:
                for key in ("subject", "type"):
                    if full[0].get(key):
                        last[key] = full[0][key]
    elif content[:1].islower():
        # Если строка не распозналась как отдельный фрагмент, не теряем
        # продолжение длинного названия дисциплины.
        last["subject"] = normalize_subject(f"{last.get('subject', '')} {content}")


def _curriculum_pair(start: str) -> int:
    """Номер штатной пары по времени начала (для корректного замещения пары дня)."""
    for pair, _, call_start, _ in PAIR_SLOTS:
        if call_start == start:
            return pair
    # В исходниках встречаются только стандартные начала. На случай нового
    # интервала сохраняем его отдельной парой, не подменяя штатные 1–6.
    return 7


def parse_curriculum_plan_sheet(rows: List[List[str]]) -> Dict[str, Dict[str, Any]]:
    """Разбирает повторяющиеся таблицы датированного расписания учебного плана.

    Результат содержит curriculum — разовые занятия по датам. Они не считаются
    ни занятиями заочной сессии, ни зачётами/защитами.
    """
    header_rows = [
        index
        for index, row in enumerate(rows)
        if len(row) > 1
        and str(row[0] or "").strip().lower() == "дни"
        and str(row[1] or "").strip().lower() == "время"
    ]
    if not header_rows:
        raise ValueError("не найдена шапка «Дни | Время | Группа»")

    result: Dict[str, Dict[str, Any]] = {}
    for header_index, header_row in enumerate(header_rows):
        end_row = header_rows[header_index + 1] if header_index + 1 < len(header_rows) else len(rows)
        header = rows[header_row]
        group_cols = [
            (column, normalize_group_name(value))
            for column, value in enumerate(header)
            if column >= 2 and value and not any(
                marker in str(value).lower() for marker in ("время", "дни", "примечание")
            )
        ]
        if not group_cols:
            continue

        # Совместные занятия иногда растянуты на две соседние колонки групп.
        spans = getattr(rows, "spans", frozenset())
        expanded = _expand_shared_cells(
            rows, spans, header_row, {column for column, _ in group_cols}
        )

        for column, group_name in group_cols:
            if not group_name:
                continue
            events: List[Dict[str, Any]] = []
            current_date: Optional[str] = None
            last: Optional[Dict[str, Any]] = None

            for row_index in range(header_row + 1, end_row):
                row = expanded[row_index]
                day_cell = str(row[0] or "").strip() if len(row) > 0 else ""
                time_cell = str(row[1] or "").strip() if len(row) > 1 else ""
                content = _clean_spaces(str(row[column] or "")) if len(row) > column else ""

                if any(marker in day_cell.lower() for marker in FOOTER_MARKERS):
                    break

                date_match = CURRICULUM_DATE_RE.match(day_cell)
                if date_match:
                    current_date = iso_from_anchor(*date_match.groups())
                    last = None

                time_match = CURRICULUM_TIME_RE.match(time_cell)
                if time_match and current_date:
                    start = _clock(time_match.group(1), time_match.group(2))
                    end = (
                        _clock(time_match.group(3), time_match.group(4))
                        if time_match.group(3)
                        else _plus_minutes(start, ACADEMIC_HOUR_MINUTES)
                    )

                    # Вторая половина той же пары начинается через пять минут
                    # после окончания первого академического часа.
                    if last and last["date"] == current_date and _clock_minutes(start) == _clock_minutes(last["end"]) + 5:
                        last["end"] = end
                        if content:
                            _merge_curriculum_content(last, content)
                        continue

                    last = None
                    if not content:
                        continue
                    items = parse_cell_text(content)
                    for item in items:
                        event: Dict[str, Any] = {
                            "date": current_date,
                            "pair": _curriculum_pair(start),
                            "start": start,
                            "end": end,
                            "subject": item["subject"],
                        }
                        for key in ("type", "room", "teacher", "subgroup"):
                            if item.get(key):
                                event[key] = item[key]
                        events.append(event)
                    last = events[-1] if len(items) == 1 and items else None
                    if last is not None:
                        last["_raw"] = content
                    continue

                # В строках без времени часто продолжаются название предмета
                # или ФИО преподавателя; относим такой текст к последней паре.
                if content and last and current_date == last["date"]:
                    _merge_curriculum_content(last, content)

            for event in events:
                event.pop("_raw", None)
            if events:
                result.setdefault(group_name, {"curriculum": []})["curriculum"].extend(events)

    return result


def is_session_sheet(rows: List[List[str]], header_row: int) -> bool:
    """Заочная сессия: в колонке «Дни» стоят конкретные даты, а не дни недели."""
    for row in rows[header_row + 1 : header_row + 8]:
        if row and SESSION_DATE_RE.match(str(row[0] or "")):
            return True
    return False


def parse_session_sheet(
    rows: List[List[str]], header_row: int, group_cols: List[Tuple[int, str]]
) -> Dict[str, Dict[str, Any]]:
    """Занятия сессии по датам. Продолжение занятия (второй час, преподаватель в следующей строке)
    дописывается к предыдущему занятию группы; время — из строки, а не из общей сетки пар."""
    result: Dict[str, Dict[str, Any]] = {}
    for col, group_name in group_cols:
        if not group_name:
            continue
        sessions: List[Dict[str, Any]] = []
        current_date: Optional[str] = None
        last: Optional[Dict[str, Any]] = None

        for r in range(header_row + 1, len(rows)):
            row = rows[r]
            day_cell = str(row[0] or "").strip() if len(row) > 0 else ""
            time_cell = str(row[1] or "") if len(row) > 1 else ""
            content = _clean_spaces(str(row[col] or "")) if len(row) > col else ""
            if any(marker in day_cell.lower() for marker in FOOTER_MARKERS):
                break

            date_match = SESSION_DATE_RE.match(day_cell)
            if date_match:
                current_date = iso_from_anchor(*date_match.groups())
                last = None
            if current_date is None:
                continue

            span = SESSION_SPAN_RE.search(time_cell)
            single = None if span else SESSION_START_RE.match(time_cell)
            if span:
                start = _clock(span.group(1), span.group(2))
                end: Optional[str] = _clock(span.group(3), span.group(4))
            elif single:
                start = _clock(single.group(1), single.group(2))
                end = _plus_minutes(start, ACADEMIC_HOUR_MINUTES)
            else:
                start, end = None, None

            if not content:
                if start:
                    last = None
                continue

            if last is not None and TEACHER_START_RE.match(content):
                teacher = normalize_teacher(content)
                last["teacher"] = ", ".join(x for x in (last.get("teacher"), teacher) if x)
                last["_raw"] = f"{last.get('_raw', last['subject'])} {content}"
                if end and last.get("end") and end > last["end"]:
                    last["end"] = end
                continue

            # Пометка отдельной строкой после преподавателя — «(англ.яз.)», «(1-я п/г)» — относится к нему;
            # без преподавателя («...язык» / «(профессиональная лексика)») это продолжение названия (ниже).
            if last is not None and last.get("teacher") and re.fullmatch(r"\([^()]*\)", content):
                last["teacher"] = f"{last['teacher']} {content}"
                last["_raw"] = f"{last.get('_raw', last['subject'])} {content}"
                continue

            # Название пары перенесено на следующую строку. Продолжение — это текст со строчной
            # буквы или любая строка без аудитории, пока у пары ещё нет преподавателя: так
            # ловится и продолжение ЗАГЛАВНЫМИ («...КООПЕРАТИВНОГО» / «ДВИЖЕНИЯ доц.Котов»).
            if last is not None and (content[:1].islower() or (not last.get("teacher") and _extract_room(content)[0] is None)):
                # Склеиваем исходный текст ячейки: по его регистру определяется тип (лекция — ЗАГЛАВНЫМИ),
                # а аудитория берётся из первой строки.
                raw = f"{last.get('_raw', last['subject'])} {content}"
                merged = parse_cell_text(raw)
                if len(merged) == 1:
                    for key in ("subject", "room", "teacher", "type"):
                        if merged[0].get(key):
                            last[key] = merged[0][key]
                    last["_raw"] = raw
                    if end and end > (last.get("end") or ""):
                        last["end"] = end
                    continue

            if not start:
                continue
            items = parse_cell_text(content)
            for item in items:
                session: Dict[str, Any] = {
                    "date": current_date,
                    "start": start,
                    "end": end,
                    "subject": item["subject"],
                }
                if item.get("type"):
                    session["type"] = item["type"]
                if item.get("room"):
                    session["room"] = item["room"]
                if item.get("teacher"):
                    session["teacher"] = item["teacher"]
                sessions.append(session)
            last = sessions[-1] if len(items) == 1 and items else None
            if last is not None:
                last["_raw"] = content

        for session in sessions:
            session.pop("_raw", None)
        empty_week = {d: [] for d in range(1, 7)}
        result[group_name] = {
            "над чертой": dict(empty_week),
            "под чертой": dict(empty_week),
            "sessions": sessions,
        }
    return result


def parse_workbook(source: Any, filename: str = "") -> Dict[str, Dict[str, Dict[int, List[Dict[str, Any]]]]]:
    """Парсит книгу расписания. source — путь или bytes."""
    rows = _read_rows(source)
    if not rows:
        return {}

    if CURRICULUM_FILE_RE.search(filename or ""):
        return parse_curriculum_plan_sheet(rows)

    exam_header = exam_header_row(rows)
    if exam_header is not None:
        return parse_exam_sheet(rows, exam_header)

    header_row = _find_header(rows)
    header = rows[header_row]
    group_cols = [
        (c, normalize_group_name(v))
        for c, v in enumerate(header)
        if c >= 2 and v and not any(x in v.lower() for x in ("время", "дни", "примечание"))
    ]
    rows = _expand_shared_cells(rows, getattr(rows, "spans", frozenset()), header_row, {c for c, _ in group_cols})

    if is_session_sheet(rows, header_row):
        return parse_session_sheet(rows, header_row, group_cols)

    result: Dict[str, Any] = {}

    for col, group_name in group_cols:
        if not group_name:
            continue
        blocks: List[Tuple[int, int, List[str], List[str], bool]] = []
        cur_day, cur_pair = 1, 1
        nad: List[str] = []
        pod: List[str] = []
        separated = False

        def commit() -> None:
            if nad or pod or separated:
                blocks.append((cur_day, cur_pair, list(nad), list(pod), separated))

        for r in range(header_row + 1, len(rows)):
            row = rows[r]
            day_cell = row[0] if len(row) > 0 else ""
            time_cell = row[1] if len(row) > 1 else ""
            content = row[col] if len(row) > col else ""

            if any(marker in day_cell.lower() for marker in FOOTER_MARKERS):
                break

            if day_cell in DAYS_MAP:
                commit()
                nad, pod, separated = [], [], False
                cur_day = DAYS_MAP[day_cell]

            for start, num in ((s, n) for n, s, _, _ in PAIR_SLOTS):
                if start in time_cell:
                    commit()
                    nad, pod, separated = [], [], False
                    cur_pair = num

            if not content:
                continue
            cleaned_dashes = re.sub(r"\s+", "", content)
            if len(cleaned_dashes) >= 2 and set(cleaned_dashes) <= SEPARATOR_CHARS:
                separated = True
            elif separated:
                pod.append(content)
            else:
                nad.append(content)

        commit()

        schedule: Dict[str, Dict[int, List[Dict[str, Any]]]] = {
            "над чертой": {d: [] for d in range(1, 7)},
            "под чертой": {d: [] for d in range(1, 7)},
        }
        slot_by_pair = {num: (start, end) for num, _, start, end in PAIR_SLOTS}

        for day, pair, nad_lines, pod_lines, has_separator in blocks:
            start, end = slot_by_pair.get(pair, ("--:--", "--:--"))
            if not has_separator:
                # разделителя нет — пара одинаковая в обеих неделях
                for item in parse_cell_text(" ".join(nad_lines)):
                    lesson = {"pair": pair, "start": start, "end": end, **item}
                    schedule["над чертой"][day].append(dict(lesson))
                    schedule["под чертой"][day].append(dict(lesson))
            else:
                # был разделитель «над/под чертой»: верхняя часть только над чертой,
                # нижняя только под чертой. Если с одной из сторон текста нет,
                # в соответствующую неделю пары нет.
                for item in parse_cell_text(" ".join(nad_lines)):
                    schedule["над чертой"][day].append({"pair": pair, "start": start, "end": end, **item})
                for item in parse_cell_text(" ".join(pod_lines)):
                    schedule["под чертой"][day].append({"pair": pair, "start": start, "end": end, **item})

        result[group_name] = schedule

    return result


def list_source_files(directory: str) -> List[str]:
    if not os.path.isdir(directory):
        return []
    names = []
    for name in sorted(os.listdir(directory)):
        if not name.lower().endswith((".xls", ".xlsx")):
            continue
        low = name.lower()
        if "kurator" in low or "peresdach" in low:
            continue  # часы куратора и пересдачи — не стабильное расписание
        names.append(os.path.join(directory, name))
    return names