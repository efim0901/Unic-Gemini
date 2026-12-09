"""Проверки импорта разовых расписаний по выполнению учебного плана."""
import unittest
from pathlib import Path

from tools.bteu_parser import parse_workbook, split_group_names
from tools.build_schedule import canonical_group_name

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "tools" / "sources"


class CurriculumPlanParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Исходные учебные книги не входят в публичный архив и хранятся отдельно.
        if not SOURCES.exists() or not list(SOURCES.glob("raspisanie-po-vyp.uch.plana*.xlsx")):
            raise unittest.SkipTest("нет локальных исходных книг tools/sources")

    def test_all_uploaded_workbooks_parse(self):
        files = sorted(SOURCES.glob("raspisanie-po-vyp.uch.plana*.xlsx"))
        self.assertEqual(len(files), 9)
        groups = {}
        total = 0
        for path in files:
            parsed = parse_workbook(str(path), path.name)
            self.assertTrue(parsed, path.name)
            for raw_name, schedule in parsed.items():
                self.assertIn("curriculum", schedule, path.name)
                for name in split_group_names(raw_name):
                    canonical = canonical_group_name(name)
                    groups.setdefault(canonical, []).extend(schedule["curriculum"])
                    total += len(schedule["curriculum"])
        self.assertEqual(len(groups), 44)
        self.assertEqual(total, 475)

    def test_wrapped_uppercase_cell_stays_a_lecture(self):
        """Лекция — название заглавными; перенос на вторую строку не должен делать её практикой."""
        path = SOURCES / "raspisanie-po-vyp.uch.plana-1.xlsx"
        parsed = parse_workbook(str(path), path.name)
        for raw_name, schedule in parsed.items():
            for item in schedule["curriculum"]:
                if "отечественная война" in item["subject"].lower():
                    self.assertEqual(item["type"], "Лекция", (raw_name, item["date"]))
                    self.assertEqual(
                        item["subject"],
                        "Великая отечественная война советского народа(в контексте второй мировой войны)",
                    )
                    self.assertEqual(item["teacher"], "доц. Котов И.С.")

    def test_two_academic_hours_are_merged_into_a_pair(self):
        path = SOURCES / "raspisanie-po-vyp.uch.plana-1-j-kurs.xlsx"
        parsed = parse_workbook(str(path), path.name)
        event = next(
            item for item in parsed["А-11"]["curriculum"]
            if item["date"] == "2026-12-03"
        )
        self.assertEqual((event["start"], event["end"]), ("10:50", "12:25"))
        self.assertEqual(event["room"], "3-16,3-36")
        self.assertIn("Конша", event["teacher"])


if __name__ == "__main__":
    unittest.main()