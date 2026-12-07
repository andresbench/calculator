"""Official Russian operator names are aliases in the bundle.

The site parses rotations with the bundle's aliases alone (`buildAliases`),
so a name the MCP server or a Russian guide uses has to be there: "Чэнь
Цяньюй", "Кей" and twelve more were missing from `roster/aliases.yaml`, and
such a rotation opened broken on the site. `export_aliases` merges
`locale_ru.json` in; a name that already means another operator is skipped
and reported, never overwritten.
"""

import json
import unittest
from contextlib import redirect_stdout
from io import StringIO

from tools.ef import export
from tools.tests.support import DATA, operators


def official() -> dict:
    return json.loads((DATA / "locale_ru.json").read_text(encoding="utf-8"))["operators"]


class OfficialNamesInTheBundle(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with redirect_stdout(StringIO()):
            cls.aliases = export.export_aliases(operators())

    def resolves(self, name: str) -> str | None:
        """What the engine's map gives this spelling, as far as the aliases decide it."""
        names = {key: record.get("name") or key for key, record in operators().items()}
        ordered = sorted(names)
        claims = {export.alias_key(key): key for key in ordered}
        for key in ordered:
            claims.setdefault(export.alias_key(names[key]), key)
        for canonical, spellings in self.aliases.items():
            key = canonical if canonical in names else next((k for k in ordered if names[k] == canonical), None)
            for spelling in spellings:
                if key and export.alias_key(spelling) not in {export.alias_key(k) for k in ordered}:
                    claims[export.alias_key(spelling)] = key
        return claims.get(export.alias_key(name))

    def test_names_missing_from_the_hand_written_list_resolve(self):
        self.assertEqual(self.resolves("Чэнь Цяньюй"), "Chen Qianyu")
        self.assertEqual(self.resolves("Кей"), "Kay")
        self.assertEqual(self.resolves("Лэватейн"), "Laevatain")
        self.assertEqual(self.resolves("чжуан фанъи"), "Zhuang Fangyi")

    def test_every_official_name_resolves_to_its_operator(self):
        names = {key: record.get("name") or key for key, record in operators().items()}
        wrong = {}
        for key, name in official().items():
            got = self.resolves(name)
            # The two Endministrator records share their names: the first one wins.
            if got is None or names.get(got) != names.get(key):
                wrong[key] = (name, got)
        self.assertEqual(wrong, {})

    def test_hand_written_aliases_stay(self):
        self.assertIn("Чень", self.aliases["Chen Qianyu"])
        self.assertIn("Эндмин", self.aliases["Endministrator"])


class MergeRule(unittest.TestCase):
    NAMES = {"A": "Alpha", "B": "Beta", "T (f)": "Twin", "T (m)": "Twin"}

    def test_a_free_name_is_added_under_the_hand_written_entry(self):
        aliases = {"Alpha": ["Al"]}
        added, collisions = export.merge_official_names(aliases, self.NAMES, {"A": "Альфа", "B": "Бета"})
        self.assertEqual((added, collisions), (2, []))
        self.assertEqual(aliases, {"Alpha": ["Al", "Альфа"], "B": ["Бета"]})

    def test_a_name_meaning_another_operator_is_skipped_and_reported(self):
        aliases = {"Beta": ["Бет"]}
        added, collisions = export.merge_official_names(aliases, self.NAMES, {"A": "бет", "B": "Alpha"})
        self.assertEqual(added, 0)
        self.assertEqual(collisions, ["бет (A) already means B", "Alpha (B) already means A"])
        self.assertEqual(aliases, {"Beta": ["Бет"]})

    def test_twins_share_a_name_without_a_collision(self):
        aliases: dict = {}
        added, collisions = export.merge_official_names(aliases, self.NAMES, {"T (f)": "Близнец", "T (m)": "Близнец"})
        self.assertEqual((added, collisions), (1, []))
        self.assertEqual(aliases, {"T (f)": ["Близнец"]})

    def test_a_name_already_meaning_the_operator_is_left_alone(self):
        aliases = {"A": ["Альфа"]}
        added, collisions = export.merge_official_names(aliases, self.NAMES, {"A": "альфа", "B": "beta"})
        self.assertEqual((added, collisions), (0, []))
        self.assertEqual(aliases, {"A": ["Альфа"]})


if __name__ == "__main__":
    unittest.main()
