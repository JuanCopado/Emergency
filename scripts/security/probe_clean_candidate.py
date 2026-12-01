"""Synthetic probe module for the quality gate (clean candidate). Not part of the application; never merged."""


def clamp_percent(value):
    if value < 0:
        return 0.0
    if value > 100:
        return 100.0
    return float(value)
