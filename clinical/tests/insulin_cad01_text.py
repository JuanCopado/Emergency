"""Undo exactly the wording of owner decision CAD-01 (24/12/2026), so the pre-edit fixtures still prove that nothing else in the insulin monitoring text changed."""
CAD01_WORDING = (
    ('administer the subcutaneous basal insulin 2--4 hours before stopping IV insulin (ADA 2026 section 16)',
     'administer the subcutaneous basal insulin 2 hours before stopping IV insulin (ADA 2027 section 16, S393; the 2026 edition printed 2--4 hours)'),
    ('**Source discrepancy (pre-existing line unchanged; owner decision required):** **Transition — A27 text and general paragraph:**',
     '**Adopted source (owner decision CAD-01, 24 December 2026):** **Transition — A27 text and general paragraph:**'),
    ("The DKA/HHS text differs from A26's 2--4 hours; this is a source/edition difference, not authorization to silently replace the existing interval.",
     "The DKA/HHS text differs from A26's 2--4 hours. By decision CAD-01 the transition line of this module uses the 2027 interval; the A26 lines above are kept as history of the previous edition."),
)


def before_cad01(text):
    for old, new in CAD01_WORDING:
        if text.count(new) != 1 or old in text:
            raise AssertionError(f'CAD-01 wording is not present exactly once: {new[:80]}')
        text = text.replace(new, old)
    return text
