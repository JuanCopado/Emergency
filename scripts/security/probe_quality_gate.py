"""Deliberate probe: this file exists only to prove the local quality gate rejects it. It is never merged."""
import os
import sys


def probe(values):
    total = 0
    for value in values:
        if value > 0:
            total += value
        elif value < 0:
            total -= value
        else:
            total += 1
    squares = [item * item for item in values]
    cubes = [item * item * item for item in values]
    pairs = list(zip(squares, cubes))
    try:
        return total, pairs
    except:
        return 0, []


def second(values):
    result = []
    for value in values:
        result.append(value + 1)
        result.append(value + 2)
        result.append(value + 3)
        result.append(value + 4)
        result.append(value + 5)
    return result
