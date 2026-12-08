"""
Независимая сверка собранного расписания с исходными файлами.

Скрипт заново, «с нуля», разбирает .xls/.xlsx на блоки «(группа, день, пара)»
и проверяет, что название каждого предмета из public/data/schedule.json
действительно встречается в тексте соответствующего блока. Это защита от
того, что парсер что-то выдумал, перепутал группу или день.

    python tools/verify_sources.py            # сверить весь кэш
    python tools/verify_sources.py --sample 8 # только первые N файлов

Код возврата 1, если найдены расхождения.
"""

import argparse
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from tools.bteu_parser import _find_header, _read_rows  # noqa: E402

SOURCES = os.path.join(ROOT, "tools", "sources")
SCHEDULE = os.path.join(ROOT, "public", "data", "schedule.json")

PAIR_STARTS = [("9.00", 1), ("10.50", 2), ("12.55", 3), ("14.40", 4), ("16.25", 5), ("18.30", 6), ("20.15", 7)]
DAYS = {"ПОНЕДЕЛЬНИК": 1, "ВТОРНИК": 2, "СРЕДА": 3, "ЧЕТВЕРГ": 4, "ПЯТНИЦА": 5, "СУББОТА": 6}
FOOTERS = ("специалист", "расписание составила", "учебно-методическ")
CURRICULUM_FILE_RE = re.compile(r"raspisanie-po-vyp\.uch\.plana", re.IGNORECASE)


def normalize(text):
    return "".join(char for char in text.upper() if char.isalpha())


def raw_blocks(path):
    """Сырые тексты по (группа, день, пара) — независимая реализация разбора."""
    rows = _read_rows(path)
    header_row = _find_header(rows)
    header = rows[header_row]
    from tools.bteu_parser import _expand_shared_cells
    gcols = {c for c, v in enumerate(header) if c >= 2 and v and not any(x in v.lower() for x in ("время", "дни", "примечание"))}
    rows = _expand_shared_cells(rows, rows.spans, header_row, gcols)
    columns = [(index, value.replace(" ", "")) for index, value in enumerate(header) if index >= 2 and value]

    blocks = {}
    for column, group in columns:
        day, pair = 1, 1
        nad, pod, separated = [], [], False

        def flush():
            if nad or pod:
                blocks[(group, day, pair)] = (" ".join(nad), " ".join(pod))

        for row in rows[header_row + 1:]:
            day_cell = row[0] if row else ""
            time_cell = row[1] if len(row) > 1 else ""
            content = row[column] if len(row) > column else ""

            if any(marker in day_cell.lower() for marker in FOOTERS):
                break
            if day_cell in DAYS:
                flush()
                nad, pod, separated = [], [], False
                day = DAYS[day_cell]
            for start, number in PAIR_STARTS:
                if start in time_cell:
                    flush()
                    nad, pod, separated = [], [], False
                    pair = number
            if not content:
                continue
            if set(content) <= set("—–-"):
                separated = True
            elif separated:
                pod.append(content)
            else:
                nad.append(content)
        flush()
    return blocks


def main():
    parser = argparse.ArgumentParser(description="Сверка расписания с исходниками")
    parser.add_argument("--sample", type=int, default=0, help="проверить только N файлов")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    if not os.path.isdir(SOURCES) or not os.listdir(SOURCES):
        print("Нет локального кэша tools/sources — сначала: python tools/build_schedule.py")
        return 2

    schedule = json.load(open(SCHEDULE, encoding="utf-8"))
    files = sorted(glob.glob(os.path.join(SOURCES, "*.xls*")))
    # Эти книги содержат датированные разовые занятия, а не стабильную
    # таблицу по дням недели. Их проверяют tests/test_curriculum_plan.py.
    files = [
        path for path in files
        if "kurator" not in os.path.basename(path).lower()
        and not CURRICULUM_FILE_RE.search(os.path.basename(path))
    ]
    if args.sample:
        files = files[: args.sample]

    # Собираем ВСЕ блоки из всех файлов: занятие группы может лежать в файле
    # потока (иностранный язык), а не в её собственном.
    pool = {}
    owners = {}
    for path in files:
        name = os.path.basename(path)
        for key, texts in raw_blocks(path).items():
            group = key[0]
            for target in re.split(r",", group):
                target = target.strip()
                pool.setdefault((target, key[1], key[2]), []).append(texts)
                owners.setdefault(target, set()).add(name)

    checked = 0
    problems = []

    for group, payload in schedule["groups"].items():
        if group not in owners:
            problems.append((group, "-", "-", "группы нет ни в одном исходном файле"))
            continue
        for week in ("над чертой", "под чертой"):
            for day in range(1, 7):
                for lesson in payload["weeks"][week][str(day)]:
                    texts = pool.get((group, day, lesson["pair"]))
                    if not texts:
                        problems.append((group, week, f"д{day} п{lesson['pair']}", "блок не найден"))
                        continue
                    needle = normalize(lesson["subject"])[:18]
                    haystack = normalize(
                        " ".join(
                            (pod if week == "под чертой" and pod else nad) for nad, pod in texts
                        )
                    )
                    checked += 1
                    if needle and needle not in haystack:
                        problems.append(
                            (group, week, f"д{day} п{lesson['pair']}", f"«{lesson['subject']}» нет в источнике")
                        )

    print(f"Файлов: {len(files)} · проверено пар: {checked} · расхождений: {len(problems)}")
    if problems:
        for item in problems[:40]:
            print(f"  ! {item[0]} {item[1]} {item[2]}: {item[3]}")
        if len(problems) > 40:
            print(f"  … ещё {len(problems) - 40}")
        return 1
    if not args.quiet:
        print("Все занятия подтверждены исходными файлами.")
    return 0


if __name__ == "__main__":
    sys.exit(main())