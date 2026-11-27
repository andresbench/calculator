"""`ult_energy` rows of the effects layer: what `effects.py` accepts and what it reports.

A row that grants Ultimate Energy names its trigger in a small vocabulary
(`consumes:`, `applies:`, `team_applies:`, `cast:`), and the simulation skips
what it does not know: a mistyped trigger would be a silent zero on the bar.
So the pipeline reports it as a problem, and these tests hold that. The last
class reads the four real records through the real loader.
"""

import unittest

from tools.ef.effects import _apply_entry, load_effects

from tools.tests.support import operators


def parse(**row) -> tuple[dict | None, list[str]]:
    """One `ult_energy` row through `_apply_entry`: the record and the problems it reported."""
    problems: list[str] = []
    record = _apply_entry({"stat": "ult_energy", "value": 4, "target": "self", **row}, where="test", problems=problems)
    return record, problems


class TriggerValidation(unittest.TestCase):
    def test_a_good_trigger_gives_no_problem(self):
        for trigger in (
            "team_applies:Solidification",
            "applies:Solidification",
            "consumes:Originium Crystals",
            "cast:Combo Skill",
            "cast:Ultimate",
            "team_applies:Solidification|team_applies:Originium Crystals",
        ):
            with self.subTest(trigger=trigger):
                record, problems = parse(trigger=trigger)
                self.assertEqual(problems, [])
                self.assertEqual(record["trigger"], trigger)

    def test_an_unknown_kind_is_a_problem(self):
        _, problems = parse(trigger="team_apply:Solidification")
        self.assertEqual(len(problems), 1)
        self.assertIn("team_apply:Solidification", problems[0])
        self.assertIn("test", problems[0])

    def test_a_kind_without_an_argument_is_a_problem(self):
        for trigger in ("applies:", "applies:   ", "applies", "consumes:"):
            with self.subTest(trigger=trigger):
                self.assertEqual(len(parse(trigger=trigger)[1]), 1)

    def test_cast_names_a_skill_type(self):
        _, problems = parse(trigger="cast:Combo")
        self.assertEqual(len(problems), 1)
        self.assertIn("not a skill type", problems[0])
        for skill_type in ("Basic Attack", "Battle Skill", "Combo Skill", "Ultimate"):
            self.assertEqual(parse(trigger=f"cast:{skill_type}")[1], [], skill_type)

    def test_a_missing_trigger_is_a_problem(self):
        self.assertEqual(len(parse()[1]), 1)
        self.assertEqual(len(parse(trigger=None)[1]), 1)
        self.assertEqual(len(parse(trigger="")[1]), 1)

    def test_every_bad_alternative_is_reported_on_its_own(self):
        # A good alternative beside a bad one does not hide it, and two bad ones are two reports.
        self.assertEqual(len(parse(trigger="team_applies:Solidification|team_apply:Solidification")[1]), 1)
        self.assertEqual(len(parse(trigger="team_apply:Solidification|cast:Combo")[1]), 2)

    def test_other_stats_are_not_checked(self):
        # `sp_return` has its own triggers; a vocabulary check on them would be a false alarm.
        problems: list[str] = []
        _apply_entry({"stat": "sp_return", "value": 5, "trigger": "cast:Battle Skill"}, where="test", problems=problems)
        _apply_entry({"stat": "atk_pct", "value": 5, "trigger": "whatever:the effect says"}, where="test", problems=problems)
        self.assertEqual(problems, [])


class Record(unittest.TestCase):
    def test_the_unit_is_energy_and_the_value_stays_as_written(self):
        record, problems = parse(trigger="cast:Combo Skill", value=15)
        self.assertEqual(problems, [])
        self.assertEqual(record["unit"], "energy")
        # Not a fraction: 15 energy is 15, never 0.15.
        self.assertEqual(record["value"], 15)
        self.assertEqual(record["rawValue"], 15)

    def test_ignore_uge_passes_through_only_when_set(self):
        record, _ = parse(trigger="consumes:Originium Crystals", skillType="Ultimate", ignoreUge=True)
        self.assertIs(record["ignoreUge"], True)
        self.assertEqual(record["skillType"], "Ultimate")
        for raw in ({}, {"ignoreUge": False}):
            with self.subTest(raw=raw):
                record, _ = parse(trigger="cast:Combo Skill", **raw)
                self.assertNotIn("ignoreUge", record)

    def test_the_cooldown_passes_through(self):
        record, _ = parse(trigger="team_applies:Solidification", cooldown=3)
        self.assertEqual(record["cooldown"], 3)


class RealRecords(unittest.TestCase):
    """The four records of the layer, through the real loader: no problem names them, and the rows are as the wiki text says."""

    @classmethod
    def setUpClass(cls):
        cls.result = load_effects(operators())
        cls.rows = {
            entry["id"]: [row for row in entry["apply"] if row["stat"] == "ult_energy"]
            for entry in cls.result["entries"]
            if any(row["stat"] == "ult_energy" for row in entry["apply"])
        }

    def test_the_loader_reports_nothing_about_ult_energy(self):
        self.assertEqual([problem for problem in self.result["problems"] if "ult_energy" in problem], [])

    def test_the_records_that_pay_energy(self):
        self.assertEqual(
            set(self.rows),
            {
                "alesh.talent.flash-frozen-for-freshness.e1",
                "alesh.talent.flash-frozen-for-freshness.e2",
                "endministrator-female.potential.the-guide.p3",
                "endministrator-male.potential.the-guide.p3",
                "estella.potential.survival-is-a-win.p5",
                "yvonne.potential.flash-freezer.p1",
            },
        )
        for rows in self.rows.values():
            for row in rows:
                self.assertEqual(row["unit"], "energy")
                self.assertEqual(row["target"], "self")

    def test_only_the_endministrators_ignores_the_gain_efficiency(self):
        for record, rows in self.rows.items():
            for row in rows:
                with self.subTest(record=record):
                    self.assertEqual(row.get("ignoreUge", False), "endministrator" in record)

    def test_estellas_p5_is_anyones_solidification_for_one_second(self):
        (row,) = self.rows["estella.potential.survival-is-a-win.p5"]
        self.assertEqual((row["trigger"], row["value"], row["cooldown"]), ("team_applies:Solidification", 5, 1))


if __name__ == "__main__":
    unittest.main()
