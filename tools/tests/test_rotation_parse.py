"""The `.rot` parser in Python: what `rotation.py parse` gives.

The engine has its own parser (`engine/src/rot.ts`); the two must read the
same file the same way, so a modifier added to one is pinned here too.
"""

import unittest
from unittest import mock

from tools.ef.rotation import PERFECT_UNUSED, check, parse, parse_line


class Modifiers(unittest.TestCase):
    aliases = {"rossi": "Rossi"}

    def steps(self, line: str) -> list[dict]:
        return parse_line(line, self.aliases, 0)

    def test_perfect_press(self):
        # `!` — pressed with perfect timing (Rossi's second sequence, #85).
        steps = self.steps("Rossi: CS1 > CS2!")
        self.assertEqual([step["perfect"] for step in steps], [False, True])
        self.assertEqual([step["sequence"] for step in steps], [1, 2])

    def test_modifiers_combine(self):
        (step,) = self.steps("Rossi: CS2~!")
        self.assertTrue(step["optional"])
        self.assertTrue(step["perfect"])
        self.assertFalse(step["uncertain"])

    def test_default_is_not_perfect(self):
        (step,) = self.steps("Rossi: CS2")
        self.assertFalse(step["perfect"])

    def test_wait_takes_no_mark(self):
        (step,) = self.steps("Rossi: WAIT 1.5s!")
        self.assertIn("error", step)


class PerfectMark(unittest.TestCase):
    """`check` warns on `!` where the engine reports `perfectUnused`: the two agree."""

    def issues(self, text: str) -> list[list[str]]:
        # Tests do not read the roster (CLAUDE.md): the public repository has none.
        with mock.patch("tools.ef.rotation.owned", side_effect=FileNotFoundError):
            return [result["issues"] for result in check(parse(text))]

    def unused(self, text: str) -> list[bool]:
        return [PERFECT_UNUSED in issues for issues in self.issues(text)]

    def test_only_the_timed_sequence_and_the_whole_cast(self):
        # Rossi's combo: «If COMBO SEQUENCE 2 is cast with perfect timing…».
        self.assertEqual(self.unused("team: Rossi\nRossi: CS1! > CS2!\nRossi: CS!"), [True, False, False])

    def test_unmarked_press_is_not_warned(self):
        self.assertEqual(self.unused("team: Rossi\nRossi: CS1 > CS2"), [False, False])

    def test_press_with_nothing_timed(self):
        # Another skill of Rossi, another operator's combo, a dodge: nothing depends on timing.
        text = "team: Rossi, Chen Qianyu\nRossi: BS!\nChen Qianyu: CS!\nRossi: DODGE!"
        self.assertEqual(self.unused(text), [True, True, True])


if __name__ == "__main__":
    unittest.main()
