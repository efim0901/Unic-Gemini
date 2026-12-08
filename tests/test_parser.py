"""
Тесты парсера стабильного расписания БТЭУ ПК.
Запуск: python -m unittest discover -s tests
"""

import os
import subprocess
import sys
import unittest
from unittest.mock import patch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from tools.bteu_parser import (  # noqa: E402
    course_of,
    detect_type,
    normalize_group_name,
    normalize_subject,
    normalize_teacher,
    parse_cell_text,
    parse_workbook,
    split_group_names,
)

SOURCES = os.path.join(ROOT, "tools", "sources")


class TestCellParsing(unittest.TestCase):
    def test_room_and_teacher(self):
        items = parse_cell_text("1-22 История белорусской государственности доц.Аксёнов А.Н.")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["room"], "1-22")
        self.assertEqual(items[0]["subject"], "История белорусской государственности")
        self.assertEqual(items[0]["teacher"], "доц. Аксёнов А.Н.")
        self.assertEqual(items[0]["type"], "Практика")

    def test_lecture_keeps_type_after_case_normalisation(self):
        items = parse_cell_text("1- 6 ИСТОРИЯ И ТЕОРИЯ КООПЕРАТИВНОГО ДВИЖЕНИЯ доц.Котов И.С.")
        self.assertEqual(items[0]["type"], "Лекция")
        self.assertEqual(items[0]["subject"], "История и теория кооперативного движения")

    def test_date_anchor_creates_separate_variant(self):
        text = (
            "1-14 СОЦИАЛЬНАЯ ПСИХОЛОГИЯ ст.пр.Демидова И.Н. "
            "с 11.12.26 ВЕЛИКАЯ ОТЕЧЕСТВЕННАЯ ВОЙНА СОВЕТСКОГО НАРОДА доц.Котов И.С."
        )
        items = parse_cell_text(text)
        self.assertEqual(len(items), 2)
        self.assertNotIn("from", items[0])
        self.assertEqual(items[1]["from"], "2026-12-11")
        self.assertEqual(items[1]["teacher"], "доц. Котов И.С.")
        self.assertEqual(items[1]["room"], "1-14", "аудитория наследуется из первого фрагмента")

    def test_teacher_contains_no_next_variant(self):
        text = "1-33 ОСНОВЫ ЗДОРОВОГО ПИТАНИЯ доц.Рощина Е.В. с 12.11.26 Основы питания доц.Рощина Е.В."
        items = parse_cell_text(text)
        for item in items:
            self.assertNotIn("с 12.11.26", item["teacher"])
        self.assertEqual(items[1]["from"], "2026-11-12")

    def test_room_variants(self):
        cases = {
            "1-38,1-39а Товароведение доц.Бань М.Ф.": "1-38,1-39а",
            "1-28/2- 3 Управление организацией ст.пр.Тишковская Т.М.": "1-28/2-3",
            "3- 6 Б.А.З Химия доц.Бань М.Ф. 2/я подгр": "3-6 Б.А.З",
            "М.А.З ИСТОРИЯ БЕЛОРУССКОЙ ГОСУДАРСТВЕННОСТИ доц.Аксёнов А.Н.": "М.А.З",
        }
        for text, expected in cases.items():
            items = parse_cell_text(text)
            self.assertEqual(items[0]["room"], expected, text)
            self.assertNotIn("Б.А.З", items[0]["subject"], text)

    def test_physical_culture_gets_gym(self):
        items = parse_cell_text("Физическая культура ст.пр.Маркевич О.П., пр.Конопацкая Е.М.")
        self.assertEqual(items[0]["room"], "Спортзал")

    def test_subgroup_is_extracted(self):
        items = parse_cell_text("3-37 Информационные технологии ст.пр.Перевислая Л.И. 1/я подгр.")
        self.assertEqual(items[0]["subgroup"], "1 подгруппа")
        self.assertNotIn("подгр", items[0]["teacher"])

    def test_junk_is_removed(self):
        items = parse_cell_text("4-26 Теория бухгалтерского учета ' пр.Шкрабков Я.Н.")
        self.assertEqual(items[0]["subject"], "Теория бухгалтерского учета")
        self.assertEqual(items[0]["teacher"], "пр. Шкрабков Я.Н.")

    def test_empty_cell(self):
        self.assertEqual(parse_cell_text(""), [])
        self.assertEqual(parse_cell_text("————————"), [])


class TestNormalisation(unittest.TestCase):
    def test_module_imports_without_xlrd(self):
        result = subprocess.run(
            [
                sys.executable,
                "-c",
                "import sys; sys.modules['xlrd'] = None; import tools.bteu_parser; print('ok')",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, msg=result.stderr or result.stdout)

    def test_group_names(self):
        self.assertEqual(normalize_group_name("А -21,Л-21"), "А-21,Л-21")
        self.assertEqual(normalize_group_name("Р -11"), "Р-11")
        self.assertEqual(split_group_names("А-21,Л-21"), ["А-21", "Л-21"])
        self.assertEqual(split_group_names("Р-11"), ["Р-11"])

    def test_course(self):
        self.assertEqual(course_of("П-31"), 3)
        self.assertEqual(course_of("А-11"), 1)

    def test_teacher_titles(self):
        cases = {
            "пр-стАдасенко А.И.": "пр.-ст. Адасенко А.И.",
            "ст. пр.Дежкунова Т.О.": "ст.пр. Дежкунова Т.О.",
            "ст.пр.Левченко Т.В.": "ст.пр. Левченко Т.В.",
            "доц.Багрянцева Е.П., доц.Целикова Л.В.": "доц. Багрянцева Е.П., доц. Целикова Л.В.",
        }
        for raw, expected in cases.items():
            self.assertEqual(normalize_teacher(raw), expected, raw)

    def test_subject_not_shouted(self):
        self.assertEqual(
            normalize_subject("ИСТОРИЯ БЕЛОРУССКОЙ ГОСУДАРСТВЕННОСТИ"),
            "История белорусской государственности",
        )
        self.assertEqual(normalize_subject("Высшая математика"), "Высшая математика")
        self.assertEqual(
            normalize_subject("ИНФОРМАЦИОННЫЕ ТЕХНОЛОГИИ В БТЭУ"),
            "Информационные технологии в БТЭУ",
            "аббревиатуры сохраняются",
        )

    def test_detect_type(self):
        self.assertEqual(detect_type("ВЫСШАЯ МАТЕМАТИКА"), "Лекция")
        self.assertEqual(detect_type("Высшая математика"), "Практика")
        self.assertEqual(detect_type("ИНФОРМАЦИОННЫЙ ЧАС"), "Информационный час")


class TestWorkbookParsing(unittest.TestCase):
    def test_empty_below_line_does_not_duplicate_above_line_lesson(self):
        rows = [
            ["Дни", "Время", "Р-11"],
            ["ПОНЕДЕЛЬНИК", "", ""],
            ["", "14.40", "1-10 ФИЛОСОФИЯ доц.Малахов Д.В."],
            ["", "", "————"],
        ]

        with patch("tools.bteu_parser._read_rows", return_value=rows):
            schedule = parse_workbook("unused")["Р-11"]

        self.assertEqual([lesson["pair"] for lesson in schedule["над чертой"][1]], [4])
        self.assertEqual(schedule["под чертой"][1], [])

    def test_lesson_without_week_separator_is_shared(self):
        rows = [
            ["Дни", "Время", "Р-11"],
            ["ПОНЕДЕЛЬНИК", "", ""],
            ["", "14.40", "1-10 ФИЛОСОФИЯ доц.Малахов Д.В."],
        ]

        with patch("tools.bteu_parser._read_rows", return_value=rows):
            schedule = parse_workbook("unused")["Р-11"]

        self.assertEqual([lesson["pair"] for lesson in schedule["над чертой"][1]], [4])
        self.assertEqual([lesson["pair"] for lesson in schedule["под чертой"][1]], [4])


class TestSharedCells(unittest.TestCase):
    """Общие для двух групп занятия и линии «над/под чертой» (растянуты на две колонки)."""

    def _grid(self, rows, spans):
        from tools.bteu_parser import _expand_shared_cells
        return _expand_shared_cells(rows, frozenset(spans), 0, {2, 3})

    def test_centered_lecture_copied_to_neighbour_group(self):
        rows = [
            ["Дни", "Время", "Ф -21", "Ф -22"],
            ["ПОНЕДЕЛЬНИК", "10.50", "      1- 2   СТАТИСТИКА доц.Лацкевич Н.В.", ""],
        ]
        grid = self._grid(rows, [(1, 2)])
        self.assertEqual(grid[1][3], rows[1][2])

    def test_separator_line_copied_to_both_groups(self):
        rows = [
            ["Дни", "Время", "Ф -21", "Ф -22"],
            ["ВТОРНИК", "9.50", "  ————————", ""],
            ["", "", "3-18 с 22.09.26 Теория", "3-11,3-30 с 22.09.26 АФР"],
        ]
        grid = self._grid(rows, [(1, 2)])
        self.assertEqual(grid[1][3], rows[1][2])
        self.assertEqual(grid[2][3], rows[2][3])

    def test_plain_group_lesson_is_not_copied(self):
        rows = [
            ["Дни", "Время", "Ф -21", "Ф -22"],
            ["ПОНЕДЕЛЬНИК", "9.00", "3-18 Макроэкономика", ""],
        ]
        grid = self._grid(rows, [])
        self.assertEqual(grid[1][3], "")

    def test_existing_right_cell_is_kept(self):
        rows = [
            ["Дни", "Время", "Ф -21", "Ф -22"],
            ["ПОНЕДЕЛЬНИК", "9.00", "      1-2 СТАТИСТИКА", "3-11 Автоматизированные"],
        ]
        grid = self._grid(rows, [(1, 2)])
        self.assertEqual(grid[1][3], "3-11 Автоматизированные")


class TestRealFiles(unittest.TestCase):
    """Проверки на настоящих файлах из tools/sources."""

    @classmethod
    def setUpClass(cls):
        path = os.path.join(SOURCES, "r-1.xls")
        if not os.path.exists(path):
            raise unittest.SkipTest("нет локального кэша tools/sources")
        cls.groups = parse_workbook(path, "r-1.xls")

    def test_group_parsed(self):
        self.assertIn("Р-11", self.groups)

    def test_weeks_and_days(self):
        schedule = self.groups["Р-11"]
        self.assertEqual(set(schedule.keys()), {"над чертой", "под чертой"})
        self.assertEqual(set(schedule["над чертой"].keys()), {1, 2, 3, 4, 5, 6})

    def test_monday_first_pair(self):
        monday = self.groups["Р-11"]["над чертой"][1]
        self.assertEqual(monday[0]["pair"], 1)
        self.assertEqual(monday[0]["subject"], "История белорусской государственности")
        self.assertEqual(monday[0]["room"], "1-22")

    def test_no_garbage_in_teachers(self):
        for week, days in self.groups["Р-11"].items():
            for day, lessons in days.items():
                for lesson in lessons:
                    teacher = lesson.get("teacher") or ""
                    self.assertNotRegex(teacher, r"\d{2}\.\d{2}\.\d{2}", f"{week} {day}")
                    self.assertNotIn("  ", lesson["subject"])

    def test_thursday_split_pair_not_duplicated_under_line(self):
        """Проверяем, что 4-я пара в четверг (Р-11) идёт ТОЛЬКО над чертой, а под чертой её нет."""
        thu_nad_pairs = [l["pair"] for l in self.groups["Р-11"]["над чертой"][4]]
        thu_pod_pairs = [l["pair"] for l in self.groups["Р-11"]["под чертой"][4]]
        self.assertIn(4, thu_nad_pairs, "4-я пара должна быть над чертой")
        self.assertNotIn(4, thu_pod_pairs, "4-я пара НЕ должна дублироваться под чертой, так как под разделителем пусто")


if __name__ == "__main__":
    unittest.main(verbosity=2)