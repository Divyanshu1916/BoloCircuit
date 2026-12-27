"""Review completed BoloCircuit boards locally. Only --send contacts Cowork."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

MAX_BYTES = 512 * 1024
PROBES = "ABC"
FAULTS = ("supply", "link", "resistor", "led")
SUPPLIES = (3.3, 3.6, 4.5, 5)
RESISTORS = (220, 330, 470, 680)


@dataclass(frozen=True)
class Board:
    """Only bounded values from the simulator. Never retain notes or identifying fields."""
    supply: float
    resistance: int
    fault: str
    readings: tuple[tuple[str, float, float], ...]
    first_fix: bool
    current: float


def require(ok):
    if not ok:
        raise ValueError("Unexpected BoloCircuit export")


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result)
        result[key] = value
    return result


def number(value, choices):
    # bool is an int subclass. Return the canonical choice, never the input spelling.
    require(type(value) in (float, int) and value in choices)
    return choices[choices.index(value)]


def parse_board(row):
    require(type(row) is dict)
    volts = number(row.get("supply"), SUPPLIES)
    ohms = number(row.get("resistance"), RESISTORS)
    fault = row.get("fault")
    require(fault in FAULTS)
    attempts = row.get("attempts")
    require(type(attempts) is list and 1 <= len(attempts) <= 2048)
    require(all(f in FAULTS for f in attempts) and attempts[-1] == fault and fault not in attempts[:-1])
    after = row.get("actual")
    require(type(after) is dict and after.get("lit") is True)
    milliamps = float(((Decimal(str(volts)) - 2) * 1000 / ohms).quantize(Decimal("0.01"), ROUND_HALF_UP))
    for field, expected in {"A": volts, "B": volts, "C": 2, "current": milliamps}.items():
        number(after.get(field), (expected,))

    # Before repair, each fault has its own signature at A, B and C.
    signatures = dict(zip(FAULTS, [(0, 0, 0), (volts, 0, 0),
                                  (volts, volts, 0), (volts, volts, volts)]))
    tests = row.get("tests")
    require(type(tests) is list and 1 <= len(tests) <= 3)
    seen, readings = set(), []
    possible = set(FAULTS)
    for test in tests:
        require(type(test) is dict)
        probe = test.get("node")
        require(probe in ("A", "B", "C") and probe not in seen)
        seen.add(probe)
        guess = number(test.get("predict"), (0, 2, volts))
        observed = number(test.get("actual"), (0, volts))
        possible = {f for f in possible if signatures[f][PROBES.index(probe)] == observed}
        readings.append((probe, guess, observed))
    require(possible == {fault})
    return Board(volts, ohms, fault, tuple(readings), len(attempts) == 1, milliamps)


def read_book(path):
    if not path.is_file():
        raise ValueError("Use a local file")
    with path.open("rb") as f:
        raw = f.read(MAX_BYTES + 1)
    require(0 < len(raw) <= MAX_BYTES)
    rows = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_object,
                      parse_constant=lambda _: require(False))
    require(type(rows) is list and 1 <= len(rows) <= 20)
    return [parse_board(row) for row in rows]


def required_id(name):
    value = os.environ.get(name, "")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,127}", value):
        raise ValueError("Missing or invalid ID")
    return value


def summary(boards):
    counts = {p: {"correct": 0, "predictions": 0} for p in PROBES}
    for board in boards:
        for probe, prediction, actual in board.readings:
            counts[probe]["predictions"] += 1
            counts[probe]["correct"] += int(prediction == actual)
    first = sum(board.first_fix for board in boards)
    return {"solved_boards": len(boards), "first_fix_count": first,
            "first_fix_percent": round(100 * first / len(boards), 1), "probes": counts}


def prompt(boards):
    return (
        "As a BoloCircuit lab instructor, use these aggregate simulated measurements only. "
        "The circuit goes from supply through A, jumper, B, resistor, C and LED to ground. "
        "Compare correct predictions against attempts at each tested probe. Ignore untested probes. "
        "Quote the first-fix percentage and make a 10-minute plan around a weak point. Give three steps: predict, measure, and explain the result. "
        "These are solved boards, not a student count. Avoid ability claims and external actions.\n"
        + json.dumps(summary(boards), sort_keys=True)
    )


def cli():
    binary = shutil.which("sarvam")
    if not binary:
        raise ValueError("CLI missing")
    # Windows npm wraps commands in a batch file. Use the installed JS entry directly.
    if os.name == "nt" and Path(binary).suffix.lower() != ".exe":
        node = shutil.which("node.exe")
        package = Path(binary).parent / "node_modules" / "@sarvam" / "cli"
        manifest = json.loads((package / "package.json").read_text("utf-8"))
        require(manifest.get("name") == "@sarvam/cli" and node)
        entry = manifest.get("bin")
        if type(entry) is dict:
            entry = entry.get("sarvam")
        require(type(entry) is str)
        script = (package / entry).resolve()
        require(script.is_relative_to(package.resolve()) and script.is_file())
        return [node, str(script)]
    return [binary]


def dispatch(message):
    agent_id = required_id("SARVAM_COWORK_AGENT_ID")
    # Use only the CLI's existing login. Do not inherit an unrelated model API key.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("SARVAM_")
           or k.upper() in ("SARVAM_CONFIG_DIR", "SARVAM_PROFILE")}
    env.update(SARVAM_OUTPUT="json", SARVAM_NO_INPUT="1", NO_COLOR="1")
    result = subprocess.run([*cli(), "agents", "run", agent_id, "-"],
                            input=message + "\n", encoding="utf-8", capture_output=True,
                            shell=False, timeout=75, check=True, env=env)
    lines = [line for line in result.stdout.splitlines() if line.strip()]
    require(bool(lines))
    last = json.loads(lines[-1])
    require(type(last) is dict and last.get("type") == "done")
    answer = last.get("final_output")
    require(type(answer) is str and bool(answer.strip()))
    # Keep terminal controls and raw CLI events out of the displayed coaching reply.
    return "".join(c for c in answer[:4800] if c.isprintable() or c == "\n")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("book", type=Path, help="A local BoloCircuit lab-book JSON export")
    parser.add_argument("--send", action="store_true",
                        help="Send just the preview through the logged-in Sarvam CLI. May incur charges.")
    args = parser.parse_args(argv)
    try:
        message = prompt(read_book(args.book))
    except (OSError, ValueError, RecursionError, OverflowError):
        print("Cannot read a valid lab book. Export completed boards again.", file=sys.stderr)
        return 2
    print(message, flush=True)
    if not args.send:
        print("Local preview only. Nothing sent.")
        return 0
    try:
        print("\nCowork teaching suggestion\n" + dispatch(message))
        return 0
    except (OSError, ValueError, subprocess.SubprocessError, RecursionError, AttributeError):
        print("No confirmed reply. Check the Cowork agent ID, CLI sign-in and session history "
              "before retrying. A remote session may have started.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
