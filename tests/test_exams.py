# python -m unittest tests/test_exams.py  (xlrd не нужен: проверяем чистые функции на синтетических строках)
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import bteu_parser as P

HEADER = ["№ п/п", "Учебная дисциплина", "Дата", "Время", "Аудитория", "Преподаватель"]


def row(*cells):
    return list(cells) + [""] * (6 - len(cells))


class ExamDates(unittest.TestCase):
    def test_all_three_forms(self):
        self.assertEqual(P.parse_exam_date(" 16.12.2026"), "2026-12-16")
        self.assertEqual(P.parse_exam_date("2026-12-05 00:00:00"), "2026-12-05")
        self.assertEqual(P.parse_exam_date("46361.0"), "2026-12-05")  # числовая дата Excel, как отдаёт xlrd

    def test_garbage_is_not_a_date(self):
        for raw in ("", "abc", "31.02.2026", "Дата"):
            self.assertIsNone(P.parse_exam_date(raw), raw)


class ExamSheet(unittest.TestCase):
    def parse(self, *rows):
        table = [row("УТВЕРЖДАЮ"), HEADER, *rows]
        header = P.exam_header_row(table)
        self.assertEqual(header, 1)
        return P.parse_exam_sheet(table, header)

    def test_wrapped_name_rooms_and_teachers_form_one_event(self):
        res = self.parse(
            row("Л -21   "),
            row("1", "Организация и правовое обеспечение", "09.11.2026", "14.40", " 1-14", "ст.пр.Миненко Е.А."),
            row("", "предпринимательской деятельности", "", "", "2- 3", "доц.Иванова А.А.,доц Петров П.П"),
        )
        exams = res["Л-21"]["exams"]
        self.assertEqual(len(exams), 1)
        exam = exams[0]
        self.assertEqual(exam["subject"], "Организация и правовое обеспечение предпринимательской деятельности")
        self.assertEqual(exam["start"], "14:40")
        self.assertEqual(exam["room"], "1-14, 2-3")
        self.assertIn("Миненко", exam["teacher"])
        self.assertTrue(exam["teacher"].endswith("Н.В.") or exam["teacher"].endswith("П.П."))
        self.assertEqual(exam["type"], "Зачёт")

    def test_differential_credit_remark_is_a_type_not_part_of_the_name(self):
        res = self.parse(
            row("Р -21"),
            row("1", "Социальная психология", "20.11.2026", " 9.00", "1-14", "доц.Демидова И.Н."),
            row("", "Дифференцированный зачёт", "", "", "", ""),
        )
        exam = res["Р-21"]["exams"][0]
        self.assertEqual(exam["subject"], "Социальная психология")
        self.assertEqual(exam["type"], "Диф. зачёт")
        self.assertEqual(exam["start"], "09:00")

    def test_course_defence_and_consultation_types(self):
        res = self.parse(
            row("Л -31"),
            row("1", "Защита курсовой работы по дисциплине", "10.12.2026", "10.50", "1-2", "доц.Козырева Н.Н."),
            row("", '"Логистика складирования"', "", "", "", ""),
            row("", "Консультация перед диф.зачётом", "05.12.2026", "14.40", "3-11", "ст.пр.Демидова Л.И."),
        )
        defence, consult = res["Л-31"]["exams"]
        self.assertEqual(defence["type"], "Защита курсовой")
        self.assertIn("Логистика складирования", defence["subject"])
        self.assertEqual(consult["type"], "Консультация")

    def test_event_without_room_is_kept(self):
        res = self.parse(
            row("К -11"),
            row("1", "Физическая культура", "12.11.2026", "12.55", "", "ст.пр.Маркевич О.П."),
        )
        exam = res["К-11"]["exams"][0]
        self.assertNotIn("room", exam)

    def test_regular_sheet_is_not_mistaken_for_exam_sheet(self):
        self.assertIsNone(P.exam_header_row([row("Дни", "Время", "Р -11")]))


if __name__ == "__main__":
    unittest.main()