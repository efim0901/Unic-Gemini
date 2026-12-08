"""
Сборка единого файла расписания для мини-приложения и бота.

    python tools/build_schedule.py            # из локального кэша tools/sources
    python tools/build_schedule.py --online   # скачать актуальные файлы с bteu.by

Результат: public/data/schedule.json — единственный источник данных
для Telegram Mini App, Cloudflare Worker и тестов.
"""

import argparse
import datetime
import glob
import io
import json
import os
import re
import sys
import urllib.parse
from collections import Counter, defaultdict
from typing import Any, Dict, List, Optional

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from tools.bteu_parser import (  # noqa: E402
    CALLS,
    DAY_TITLES,
    course_of,
    list_source_files,
    normalize_group_name,
    parse_workbook,
    split_group_names,
)

SOURCES_DIR = os.path.join(ROOT, "tools", "sources")
OUT_PATH = os.path.join(ROOT, "public", "data", "schedule.json")

# Состав факультетов повторяет страницы bteu.by «Стабильное расписание».
FACULTIES: List[Dict[str, Any]] = [
    {
        "code": "FEU",
        "short": "ФЭУ",
        "name": "Факультет экономики и управления",
        "url": "https://bteu.by/studentu/obrazovanie-i-praktika/raspisanie-zanyatij/stabilnoe-raspisanie-feu/",
    },
    {
        "code": "FKIF",
        "short": "ФКИФ",
        "name": "Факультет коммерции и финансов",
        "url": "https://bteu.by/studentu/obrazovanie-i-praktika/raspisanie-zanyatij/stabilnoe-raspisanie-fkif/",
    },
]

GROUP_FACULTY: Dict[str, str] = {
    # ФЭУ
    "А-11": "FEU", "А-21": "FEU", "А-31": "FEU", "А-41": "FEU",
    "Е-11": "FEU", "Е-21": "FEU", "Е-31": "FEU", "Е-41": "FEU",
    "И-11": "FEU", "И-21": "FEU", "И-31": "FEU", "И-41": "FEU",
    "М-11": "FEU", "М-21": "FEU", "М-31": "FEU",
    "П-11": "FEU", "П-12": "FEU", "П-13": "FEU",
    "П-21": "FEU", "П-22": "FEU", "П-23": "FEU",
    "П-31": "FEU", "П-32": "FEU", "П-33": "FEU",
    "П-41": "FEU", "П-42": "FEU",
    "Э-11": "FEU", "Э-21": "FEU",
    # ФКИФ
    "К-11": "FKIF",
    "Л-11": "FKIF", "Л-21": "FKIF", "Л-22": "FKIF", "Л-31": "FKIF", "Л-41": "FKIF",
    "Р-11": "FKIF", "Р-21": "FKIF", "Р-31": "FKIF", "Р-41": "FKIF",
    # заочная форма (сессия), факультет коммерции и финансов
    "Бс-21з": "FKIF", "Бс-22з": "FKIF", "Кс-21з": "FKIF", "Лс-21з": "FKIF", "Лс-22з": "FKIF",
    "Лс-23з": "FKIF", "Р-21з": "FKIF", "Рс-21з": "FKIF", "Тс-21з": "FKIF",
    "Т-21": "FKIF", "У-11": "FKIF",
    "Ф-11": "FKIF", "Ф-21": "FKIF", "Ф-22": "FKIF", "Ф-31": "FKIF",
}

PREFIX_FACULTY = {
    "А": "FEU", "Е": "FEU", "И": "FEU", "М": "FEU", "П": "FEU", "Э": "FEU",
    "К": "FKIF", "Л": "FKIF", "Р": "FKIF", "Т": "FKIF", "У": "FKIF", "Ф": "FKIF",
}

# График учебных недель 1-го семестра 2026/2027 (чередование «над/под чертой»).
WEEK_CALENDAR = {
    "над чертой": [
        ["2026-09-14", "2026-09-20"], ["2026-09-28", "2026-10-04"],
        ["2026-10-12", "2026-10-18"], ["2026-10-26", "2026-11-01"],
        ["2026-11-09", "2026-11-15"], ["2026-11-23", "2026-11-29"],
        ["2026-12-07", "2026-12-13"], ["2026-12-21", "2026-12-27"],
    ],
    "под чертой": [
        ["2026-09-21", "2026-09-27"], ["2026-10-05", "2026-10-11"],
        ["2026-10-19", "2026-10-25"], ["2026-11-02", "2026-11-08"],
        ["2026-11-16", "2026-11-22"], ["2026-11-30", "2026-12-06"],
        ["2026-12-14", "2026-12-20"], ["2026-12-28", "2027-01-03"],
    ],
}

SKIP_URL_PARTS = ("kurator", "peresdach", "chas-kuratora")

# Файлы расписания сессии заочной формы: в имени есть «z-s-» (например r-21z-s-09_10_26-po-30_10_26.xlsx).
SESSION_FILE_RE = re.compile(r"z-s-", re.IGNORECASE)
# Разовые изменения расписания дневных групп — отдельно от стабильных книг и сессий.
CURRICULUM_FILE_RE = re.compile(r"raspisanie-po-vyp\.uch\.plana", re.IGNORECASE)

# Языковые потоки лежат отдельными файлами и касаются не всей группы.
# Студент выбирает свой язык, остальные потоки скрываются.
LANG_FILE_PATTERNS = [
    (re.compile(r"-nem\.yaz", re.IGNORECASE), "de"),
    (re.compile(r"-russ\.yaz", re.IGNORECASE), "ru"),
]

LANGUAGES = {
    "de": "Немецкий язык",
    "ru": "Русский язык как иностранный",
}


def language_of_file(filename: str) -> Optional[str]:
    for pattern, code in LANG_FILE_PATTERNS:
        if pattern.search(filename or ""):
            return code
    return None


HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    ),
}


# Загрузка исходников

def fetch_online() -> List[Dict[str, Any]]:
    """Скачивает актуальные книги расписания со страниц факультетов."""
    import requests
    import urllib3
    from bs4 import BeautifulSoup

    urllib3.disable_warnings()
    session = requests.Session()
    session.headers.update(HEADERS)
    session.verify = False

    books: List[Dict[str, Any]] = []
    seen: set = set()
    for faculty in FACULTIES:
        page = session.get(faculty["url"], timeout=30)
        page.raise_for_status()
        soup = BeautifulSoup(page.text, "html.parser")
        for link in soup.find_all("a", href=True):
            href = link["href"]
            if not href.lower().endswith((".xls", ".xlsx")):
                continue
            full = urllib.parse.urljoin(faculty["url"], href)
            name = os.path.basename(urllib.parse.urlparse(full).path)
            if any(part in full.lower() for part in SKIP_URL_PARTS):
                continue
            if name in seen:
                continue
            seen.add(name)
            response = session.get(full, timeout=45)
            response.raise_for_status()
            books.append({"name": name, "content": response.content, "faculty": faculty["code"]})
            # Сохраняем скачанное в кэш: верификатор (verify_sources.py) сверяет расписание именно с ним.
            os.makedirs(SOURCES_DIR, exist_ok=True)
            with open(os.path.join(SOURCES_DIR, name), "wb") as out:
                out.write(response.content)
            print(f"   ↓ {name} ({faculty['short']}, {len(response.content)} байт)")

    # Расписание сессии заочников и разовые изменения учебного плана лежат отдельно
    # от страниц «Стабильное расписание». Берём эти книги из локального кэша.
    for path in list_source_files(SOURCES_DIR):
        name = os.path.basename(path)
        if not (SESSION_FILE_RE.search(name) or CURRICULUM_FILE_RE.search(name)) or name in seen:
            continue
        seen.add(name)
        with open(path, "rb") as handle:
            content = handle.read()
        books.append({"name": name, "content": content, "faculty": None})
        kind = "сессия заочников" if SESSION_FILE_RE.search(name) else "разовое расписание учебного плана"
        print(f"   ↺ {name} ({kind}, из локального кэша, {len(content)} байт)")
    return books


def load_local_books() -> List[Dict[str, Any]]:
    books = []
    for path in list_source_files(SOURCES_DIR):
        with open(path, "rb") as handle:
            books.append({"name": os.path.basename(path), "content": handle.read(), "faculty": None})
    return books


# Слияние

def empty_schedule() -> Dict[str, Dict[int, List[Dict[str, Any]]]]:
    return {
        "над чертой": {day: [] for day in range(1, 7)},
        "под чертой": {day: [] for day in range(1, 7)},
    }


def canonical_group_name(name: str) -> str:
    """Исправляет сокращённую запись курса вроде «Е-3» по известному списку групп."""
    if name in GROUP_FACULTY:
        return name
    candidates = [
        known for known in GROUP_FACULTY
        if known.startswith(name) and known[len(name):].isdigit()
    ]
    return candidates[0] if len(candidates) == 1 else name


def lesson_key(lesson: Dict[str, Any]) -> tuple:
    return (
        lesson.get("pair"),
        lesson.get("subject"),
        lesson.get("room"),
        lesson.get("teacher"),
        lesson.get("from"),
        lesson.get("lang"),
    )


def merge_schedule(
    target: Dict[str, Dict[int, List[Dict[str, Any]]]],
    source: Dict[str, Dict[int, List[Dict[str, Any]]]],
    lang: Optional[str] = None,
) -> int:
    added = 0
    for week in ("над чертой", "под чертой"):
        for day in range(1, 7):
            bucket = target[week][day]
            existing = {lesson_key(item) for item in bucket}
            for lesson in source.get(week, {}).get(day, []):
                key = lesson_key({**lesson, "lang": lang})
                if key in existing:
                    continue
                existing.add(key)
                item = dict(lesson)
                if lang:
                    # занятие потока: показываем только тем, кто выбрал этот язык
                    item["lang"] = lang
                bucket.append(item)
                added += 1
    return added


def inherit_rooms(groups: Dict[str, Any]) -> int:
    """Если у варианта не указана аудитория — берём её у соседа по той же паре."""
    fixed = 0
    for group in groups.values():
        for week in ("над чертой", "под чертой"):
            for day in range(1, 7):
                by_pair: Dict[int, List[Dict[str, Any]]] = defaultdict(list)
                for lesson in group["weeks"][week][day]:
                    by_pair[lesson["pair"]].append(lesson)
                for lessons in by_pair.values():
                    known = {item.get("room") for item in lessons if item.get("room")}
                    if len(known) == 1:
                        room = known.pop()
                        for item in lessons:
                            if not item.get("room"):
                                item["room"] = room
                                fixed += 1
    return fixed


def finalize(groups: Dict[str, Any]) -> None:
    for group in groups.values():
        sessions = group.get("sessions") or []
        if sessions:
            unique: Dict[tuple, Dict[str, Any]] = {}
            for item in sessions:
                key = (item["date"], item["start"], item["subject"], item.get("room"), item.get("teacher"))
                unique.setdefault(key, item)
            group["sessions"] = sorted(unique.values(), key=lambda s: (s["date"], s["start"], s["subject"]))
            group["form"] = "заочная"
        else:
            group.pop("sessions", None)

        exams = group.get("exams") or []
        if exams:
            unique_exams: Dict[tuple, Dict[str, Any]] = {}
            for item in exams:
                key = (item["date"], item["start"], item["subject"], item.get("room"), item.get("teacher"))
                unique_exams.setdefault(key, item)
            group["exams"] = sorted(unique_exams.values(), key=lambda e: (e["date"], e["start"], e["subject"]))
        else:
            group.pop("exams", None)

        curriculum = group.get("curriculum") or []
        if curriculum:
            unique_curriculum: Dict[tuple, Dict[str, Any]] = {}
            for item in curriculum:
                key = (
                    item["date"], item["start"], item.get("end"), item["subject"],
                    item.get("room"), item.get("teacher"), item.get("subgroup"),
                )
                unique_curriculum.setdefault(key, item)
            group["curriculum"] = sorted(
                unique_curriculum.values(),
                key=lambda event: (event["date"], event["start"], event["subject"]),
            )
        else:
            group.pop("curriculum", None)

    for group in groups.values():
        for week in ("над чертой", "под чертой"):
            for day in range(1, 7):
                lessons = group["weeks"][week][day]
                for lesson in lessons:
                    for key in ("room", "teacher", "subgroup", "from"):
                        if lesson.get(key) in (None, ""):
                            lesson.pop(key, None)
                lessons.sort(key=lambda l: (l["pair"], l.get("from") or "", l["subject"]))

        # какие языковые потоки вообще есть у группы
        codes = sorted(
            {
                lesson["lang"]
                for week in ("над чертой", "под чертой")
                for day in range(1, 7)
                for lesson in group["weeks"][week][day]
                if lesson.get("lang")
            }
        )
        if codes:
            group["languages"] = codes


def build(use_online: bool) -> Dict[str, Any]:
    books = fetch_online() if use_online else load_local_books()
    if not books:
        raise SystemExit("Не найдено ни одной книги расписания")

    groups: Dict[str, Any] = {}
    stats = Counter()
    unknown_groups = set()
    collisions = []
    languages_used = set()
    failed_books: List[str] = []
    pending_exams: Dict[str, List[Dict[str, Any]]] = defaultdict(list)

    for book in books:
        try:
            parsed = parse_workbook(book["content"], book["name"])
        except Exception as exc:  # noqa: BLE001
            print(f"   ! {book['name']}: {exc}")
            failed_books.append(book["name"])
            continue

        language = language_of_file(book["name"])
        if language:
            languages_used.add(language)

        for raw_group, schedule in parsed.items():
            names = [canonical_group_name(name) for name in split_group_names(raw_group)]
            if "exams" in schedule:
                # график зачётов: события на даты у уже существующих групп, новые группы он не создаёт
                for name in names:
                    pending_exams[name].extend(schedule["exams"])
                continue
            if "curriculum" in schedule:
                # Разовые занятия по выполнению учебного плана накладываются
                # на стабильное расписание, но не меняют форму обучения группы.
                for name in names:
                    group = groups.setdefault(
                        name,
                        {
                            "faculty": GROUP_FACULTY.get(name) or PREFIX_FACULTY.get(name[:1], "FEU"),
                            "course": course_of(name),
                            "weeks": empty_schedule(),
                        },
                    )
                    if name not in GROUP_FACULTY:
                        unknown_groups.add(name)
                    group.setdefault("curriculum", []).extend(schedule["curriculum"])
                continue
            for name in names:
                group = groups.setdefault(
                    name,
                    {
                        "faculty": GROUP_FACULTY.get(name) or PREFIX_FACULTY.get(name[:1], "FEU"),
                        "course": course_of(name),
                        "weeks": empty_schedule(),
                    },
                )
                if name not in GROUP_FACULTY:
                    unknown_groups.add(name)
                stats["lessons"] += merge_schedule(group["weeks"], schedule, language)
                group.setdefault("sessions", []).extend(schedule.get("sessions", []))

    unknown_exam_groups = sorted(name for name in pending_exams if name not in groups)
    for name, items in pending_exams.items():
        if name in groups:
            groups[name]["exams"] = items

    # Коллизии: две разные дисциплины в одном слоте у одной группы.
    # Занятия языковых потоков исключаем — они и есть альтернатива по выбору.
    for name, group in groups.items():
        for week in ("над чертой", "под чертой"):
            for day in range(1, 7):
                slots: Dict[tuple, List[Dict[str, Any]]] = defaultdict(list)
                for lesson in group["weeks"][week][day]:
                    if lesson.get("lang"):
                        continue
                    slots[(lesson["pair"], lesson.get("from") or "")].append(lesson)
                for slot, lessons in slots.items():
                    if len(lessons) > 1:
                        collisions.append(
                            (name, week, day, slot[0], [x["subject"] for x in lessons])
                        )

    stats["rooms_filled"] = inherit_rooms(groups)
    finalize(groups)

    lessons_total = sum(
        len(group["weeks"][week][day])
        for group in groups.values()
        for week in ("над чертой", "под чертой")
        for day in range(1, 7)
    )
    lessons_dated = sum(
        1
        for group in groups.values()
        for week in ("над чертой", "под чертой")
        for day in range(1, 7)
        for lesson in group["weeks"][week][day]
        if lesson.get("from")
    )
    no_teacher = sum(
        1
        for group in groups.values()
        for week in ("над чертой", "под чертой")
        for day in range(1, 7)
        for lesson in group["weeks"][week][day]
        if not lesson.get("teacher")
    )
    no_room = sum(
        1
        for group in groups.values()
        for week in ("над чертой", "под чертой")
        for day in range(1, 7)
        for lesson in group["weeks"][week][day]
        if not lesson.get("room")
    )

    faculties = []
    for faculty in FACULTIES:
        members = sorted(
            (name for name, data in groups.items() if data["faculty"] == faculty["code"]),
            key=lambda g: (course_of(g), g),
        )
        faculties.append({**faculty, "groups": members})

    payload = {
        "meta": {
            "version": "3.0",
            "updated_at": datetime.datetime.now(datetime.timezone.utc)
            .replace(microsecond=0)
            .isoformat()
            .replace("+00:00", "Z"),
            "university": "БТЭУ ПК",
            "universityFull": (
                "Белорусский торгово-экономический университет "
                "потребительской кооперации"
            ),
            "city": "Гомель",
            "semester": "1 семестр 2026/2027",
            "source": "https://bteu.by/studentu/obrazovanie-i-praktika/raspisanie-zanyatij/",
            "total_groups": len(groups),
            "total_lessons": lessons_total,
            "total_exams": sum(len(g.get("exams", [])) for g in groups.values()),
            "total_curriculum": sum(len(g.get("curriculum", [])) for g in groups.values()),
        },
        "calls": CALLS,
        "weekCalendar": WEEK_CALENDAR,
        "languages": {code: LANGUAGES[code] for code in sorted(languages_used)},
        "faculties": faculties,
        "groups": groups,
    }

    report = {
        "failed_books": failed_books,
        "books": len(books),
        "groups": len(groups),
        "lessons": lessons_total,
        "dated_variants": lessons_dated,
        "lessons_without_teacher": no_teacher,
        "lessons_without_room": no_room,
        "rooms_inherited": stats["rooms_filled"],
        "unknown_groups": sorted(unknown_groups),
        "exams": sum(len(g.get("exams", [])) for g in groups.values()),
        "groups_with_exams": sum(1 for g in groups.values() if g.get("exams")),
        "curriculum": sum(len(g.get("curriculum", [])) for g in groups.values()),
        "groups_with_curriculum": sum(1 for g in groups.values() if g.get("curriculum")),
        "unknown_exam_groups": unknown_exam_groups,
        "collisions": collisions,
        "languages": sorted(languages_used),
        "groups_with_languages": sum(1 for g in groups.values() if g.get("languages")),
        "days_used": sorted({day for g in groups.values() for day in range(1, 7)
                             if any(g["weeks"][w][day] for w in ("над чертой", "под чертой"))}),
        "pairs_used": sorted({l["pair"] for g in groups.values()
                              for w in ("над чертой", "под чертой") for d in range(1, 7)
                              for l in g["weeks"][w][d]}),
    }
    return payload, report


def main() -> None:
    parser = argparse.ArgumentParser(description="Сборка расписания БТЭУ ПК")
    parser.add_argument("--online", action="store_true", help="скачать исходники с bteu.by")
    parser.add_argument("--offline", action="store_true", help="только локальный кэш, без сети")
    parser.add_argument(
        "--report",
        default=None,
        help="куда записать JSON-отчёт о разборе (по умолчанию не пишется)",
    )
    args = parser.parse_args()

    use_online = args.online
    if not use_online and not args.offline and not list_source_files(SOURCES_DIR):
        # Кэш tools/sources не хранится в репозитории: если он пуст, качаем сами.
        print("Локальный кэш tools/sources пуст — скачиваю расписание с bteu.by…")
        use_online = True

    payload, report = build(use_online)

    # Защита: если часть файлов не разобралась (нет xlrd, битый файл, сбой сети), не затираем рабочие данные
    # частичной сборкой. Сборка падает с ошибкой, и CI не выкатывает урезанное расписание.
    previous_groups = 0
    if os.path.exists(OUT_PATH):
        with open(OUT_PATH, encoding="utf-8") as handle:
            previous_groups = len((json.load(handle) or {}).get("groups", {}))
    if report["failed_books"] and report["groups"] < previous_groups:
        print(f"✗ не разобрано файлов: {len(report['failed_books'])} — расписание НЕ записано")
        print(f"  было групп: {previous_groups}, стало бы: {report['groups']}")
        raise SystemExit(1)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))

    if args.report:
        os.makedirs(os.path.dirname(args.report), exist_ok=True)
        with open(args.report, "w", encoding="utf-8") as handle:
            json.dump(report, handle, ensure_ascii=False, indent=2)

    size = os.path.getsize(OUT_PATH)
    print(f"✓ {OUT_PATH}")
    print(f"  книг: {report['books']}, групп: {report['groups']}, пар: {report['lessons']}")
    print(f"  вариантов с датой «с …»: {report['dated_variants']}")
    print(f"  зачёты и защиты: {report['exams']} (групп: {report['groups_with_exams']})")
    print(f"  разовые занятия учебного плана: {report['curriculum']} (групп: {report['groups_with_curriculum']})")
    if report["unknown_exam_groups"]:
        print(f"  ! зачёты для неизвестных групп пропущены: {', '.join(report['unknown_exam_groups'])}")
    print(f"  без преподавателя: {report['lessons_without_teacher']}, без аудитории: {report['lessons_without_room']}"
          f" (унаследовано: {report['rooms_inherited']})")
    print(f"  дни: {report['days_used']}, пары: {report['pairs_used']}")
    print(f"  языковые потоки: {report['languages']} (групп: {report['groups_with_languages']})")
    print(f"  размер: {size / 1024:.0f} КБ")
    if report["unknown_groups"]:
        print(f"  ! неизвестные группы: {report['unknown_groups']}")
    if report["collisions"]:
        print(f"  ! коллизий слотов: {len(report['collisions'])}")
        for item in report["collisions"][:10]:
            print("   ", item)
    print("  (подробный отчёт: --report build_report.json)")


if __name__ == "__main__":
    main()