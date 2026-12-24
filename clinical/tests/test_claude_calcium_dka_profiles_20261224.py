"""Claude Code revisions of 2026-12-24: calcium content of CIMA 49072 (CA-02) and the ADA 2027 basal-insulin interval (CAD-01). Review-only; the Gemini files stay byte for byte."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
HYPERK, TRAUMA, DKA = "tx-severe-hyperkalemia-adult", "tx-major-trauma-hemorrhagic-shock-adult", "tx-dka-hhs-adult"
REVISIONS = {r["profile_id"]: r for r in MANIFEST["revisions"] if r["profile_id"] in (HYPERK, TRAUMA, DKA)}
ROWS = {r["profile_id"]: r for r in closure.p1_batches_report(batches=(1, 3, 4))["profiles"]}


def _load(pid, key):
    return json.loads((ROOT / "references" / REVISIONS[pid]["dir"] / REVISIONS[pid][key]).read_text(encoding="utf-8"))


def _strings(node, path=()):
    if isinstance(node, dict):
        for key, value in node.items():
            yield from _strings(value, (*path, key))
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from _strings(value, (*path, index))
    elif isinstance(node, str):
        yield path, node


class CalciumAndDkaProfiles(unittest.TestCase):
    def test_revisions_are_hash_pinned_review_only_and_keep_their_base(self):
        self.assertEqual(len(REVISIONS), 3)
        for pid, revision in REVISIONS.items():
            directory = ROOT / "references" / revision["dir"]
            for name, digest in ((revision["file"], revision["sha256"]), (revision["base_file"], revision["base_sha256"])):
                self.assertEqual(hashlib.sha256((directory / name).read_bytes()).hexdigest(), digest, name)
            row = ROWS[pid]
            self.assertEqual((row["file"], row["structural_problems"], row["material_blockers"]), (revision.get("superseded_by_file", revision["file"]), [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]), pid)
            current = _load(pid, "file")
            note = current["claude_code_revision"]
            self.assertIn("NOT a Gemini delivery", note["authored_by"])
            self.assertEqual((note["owner_response_literal"], note["owner_clinical_acceptance"]), ("Si", revision["owner_clinical_acceptance"]))
            self.assertIs(note["runtime_allowed"], False)
            for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
                self.assertIs(current[flag], False, (pid, flag))

    def test_spanish_calcium_chloride_supplies_4565_mmol_not_68(self):
        self.assertAlmostEqual(9.13 / 2, 4.565)
        self.assertAlmostEqual(4.565 / 0.225, 20.3, places=1)
        self.assertEqual(round(100 * 4.565 / 6.8), 67)
        self.assertAlmostEqual(30 * 0.225, 6.75)
        for pid in (HYPERK, TRAUMA):
            self.assertIn("CIMA 49072`, `6,8 mmol" if pid == TRAUMA else "`CIMA 49072` — `6,8 mmol`", json.dumps(_load(pid, "base_file"), ensure_ascii=False))
            current = _load(pid, "file")
            clinical = json.dumps({k: v for k, v in current.items() if k != "claude_code_revision"}, ensure_ascii=False)
            for stale in ("(`6,8 mmol`, `CIMA 49072`", "`CIMA 49072`, `6,8 mmol", "`CIMA 49072`: `6,8 mmol", "`CIMA 49072` — `6,8 mmol`", "guarda universal de equivalencia 3×"):
                self.assertNotIn(stale, clinical, pid)
            self.assertIn("4,565 mmol", current["national_pharmacological_and_regulatory_adapters"]["ES"]["verified_products"][1])
            # United States: dihydrate product, unchanged.
            self.assertEqual(current["national_pharmacological_and_regulatory_adapters"]["US"], _load(pid, "base_file")["national_pharmacological_and_regulatory_adapters"]["US"])

    def test_the_correction_changes_no_calcium_volume_or_time(self):
        def regimen(profile, stratum, index):
            return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"][stratum]["medications"][index]["regimen"]
        order = "**Pauta UKKA 2023/2026:** **`30 mL` de Gluconato cálcico 10 %** IV en `10 minutos` (vía periférica o central) O **`10 mL` de Cloruro cálcico 10 %** IV en `5 minutos`"
        for key in ("base_file", "file"):
            self.assertIn(order, regimen(_load(HYPERK, key), 0, 0))
            trauma = regimen(_load(TRAUMA, key), 1, 1)
            for needle in ("**`iCa2+ < 0,9 mmol/L`**", "Cloruro cálcico 10 % `10 mL`", "Gluconato cálcico 10 % `30 mL`"):
                self.assertIn(needle, trauma)
        corrected = regimen(_load(HYPERK, "file"), 0, 0)
        self.assertIn("no cambia la pauta ni autoriza un volumen mayor", corrected)
        for pid in (HYPERK, TRAUMA):
            self.assertNotRegex(json.dumps(_load(pid, "file"), ensure_ascii=False), r"14[.,]9|15 mL")

    def test_only_the_basal_interval_changes_in_dka(self):
        base, current = _load(DKA, "base_file"), _load(DKA, "file")
        guard = current["treatment_and_pharmacological_preparation"]["resolution_and_transition_rule_ada2024"]["mandatory_sc_overlap_guard"]
        self.assertIn("administrar insulina basal SC **`2 horas` ANTES de suspender la bomba de insulina IV**", guard)
        self.assertIn("ADA Standards of Care 2027, Section 16", guard)
        self.assertEqual([s["id"] for s in current["primary_sources"][1:3]], ["ADA-2027-SECTION-16-HOSPITAL", "ADA-2026-SECTION-16-HOSPITAL"])
        skip = ("claude_code_revision", "primary_sources", "profile_version", "self_review_disclosure")
        old = {p: t for p, t in _strings(base) if p[0] not in skip}
        new = {p: t for p, t in _strings(current) if p[0] not in skip}
        self.assertEqual(old.keys(), new.keys())
        changed = [p for p in old if old[p] != new[p]]
        self.assertEqual(len(changed), 6)
        for path in changed:
            self.assertIn("2027", new[path], path)

    def test_historical_pack_points_to_the_correction(self):
        pack = ROOT / "references/closure-pack-20261130"
        note = (pack / "NOTA_CORRECCION_CALCIO_49072_20261224.md").read_text(encoding="utf-8")
        wrong = sorted(p.name for p in pack.glob("*.json") if "49072" in (text := p.read_text(encoding="utf-8")) and "6,8 mmol" in text)
        self.assertEqual(len(wrong), 4)
        for name in wrong:
            self.assertIn(f"`{name}`", note)


if __name__ == "__main__":
    unittest.main()
