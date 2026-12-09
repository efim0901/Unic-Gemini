"""Перенос названия пары на следующую строку в таблицах сессии (заочники)."""
import unittest
from pathlib import Path

from tools.bteu_parser import parse_workbook, split_group_names
from tools.build_schedule import canonical_group_name

SOURCES = Path(__file__).resolve().parents[1] / "tools" / "sources"
FRAGMENTS = {"Движения", "Операций", "Технологий", "Право", "Беларуси", "Программирование", "(англ.яз.)", "(профессиональная лексика)"}


def sessions_of(filename):
    path = SOURCES / filename
    result = {}
    for raw_name, schedule in parse_workbook(str(path), path.name).items():
        for name in split_group_names(raw_name):
            result.setdefault(canonical_group_name(name), []).extend(schedule.get("sessions", []))
    return result


class SessionWrapTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Таблицы заочников не входят в публичный архив.
        if not SOURCES.exists() or not list(SOURCES.glob("*z-s-*.xlsx")):
            raise unittest.SkipTest("нет локальных таблиц сессии tools/sources")

    def test_uppercase_continuation_joins_the_pair(self):
        group = sessions_of("ks-11z-s-11.11.26-po-27.11.26-1.xlsx")["Кс-11з"]
        lesson = next(x for x in group if x["date"] == "2026-11-23" and x["start"] == "20:15")
        self.assertEqual(lesson["subject"], "Консультация история и теория кооперативного движения")
        self.assertEqual((lesson["room"], lesson["teacher"], lesson["end"]), ("1-30", "доц. Котов И.С.", "21:50"))

    def test_no_orphan_fragments_in_any_session_file(self):
        for path in sorted(SOURCES.glob("*z-s-*.xlsx")):
            for group, lessons in sessions_of(path.name).items():
                for lesson in lessons:
                    self.assertNotIn(lesson["subject"], FRAGMENTS, (path.name, group, lesson["date"]))

    def test_room_survives_lowercase_continuation(self):
        group = sessions_of("ks-11z-s-11.11.26-po-27.11.26-1.xlsx")["Кс-11з"]
        lesson = next(x for x in group if x["date"] == "2026-11-27" and x["start"] == "16:25")
        self.assertEqual(lesson["room"], "2-6")
        self.assertEqual(lesson["teacher"], "доц. Котов И.С.")

    def test_parenthesis_belongs_to_subject_or_teacher(self):
        group = sessions_of("ls-212223z-s-27_10_26-po-13_11_26.xlsx")["Лс-22з"]
        lesson = next(x for x in group if x["date"] == "2026-11-11" and x["start"] == "09:00")
        self.assertEqual(lesson["subject"], "ЗАЧЕТ Белорусский язык (профессиональная лексика)")
        self.assertEqual(lesson["teacher"], "доц. Федорцова Е.Г.")


if __name__ == "__main__":
    unittest.main()