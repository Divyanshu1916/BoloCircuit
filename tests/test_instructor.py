"""Offline instructor tests. No microphone, API access or CLI installation needed."""
from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch

from tools import cowork_review as review
from tools import voice_viva as voice

SECRET = "private-note-should-never-leave"
NEWEST = {
    "fault": "resistor", "supply": 3.6, "resistance": 470,
    "tests": [{"node": "B", "predict": 3.6, "actual": 3.6},
              {"node": "C", "predict": 0, "actual": 0}],
    "attempts": ["resistor"],
    "actual": {"A": 3.6, "B": 3.6, "C": 2, "current": 3.4, "lit": True},
    "idea": SECRET, "explanation": SECRET, "date": SECRET, "locale": SECRET,
}
OLDER = {
    "fault": "led", "supply": 5, "resistance": 330,
    "tests": [{"node": "B", "predict": 0, "actual": 5},
              {"node": "C", "predict": 5, "actual": 5}],
    "attempts": ["link", "led"],
    "actual": {"A": 5, "B": 5, "C": 2, "current": 9.09, "lit": True},
    "idea": SECRET, "explanation": SECRET,
}


class InstructorTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.path = Path(temporary.name) / "BoloCircuit-lab-book.json"
        self.path.write_text(json.dumps([NEWEST, OLDER]), encoding="utf-8")
        self.out = io.StringIO()
        self.enterContext(redirect_stdout(self.out))
        self.enterContext(redirect_stderr(self.out))
        self.enterContext(patch.dict(os.environ, {
            "SARVAM_VOICE_API_KEY": SECRET, "SARVAM_VOICE_APP_ID": "a1",
            "SARVAM_VOICE_WORKSPACE_ID": "w1", "SARVAM_VOICE_ORG_ID": "o1",
            "SARVAM_COWORK_AGENT_ID": "ag_Test-123",
        }, clear=True))
        self.run_cli = self.enterContext(patch.object(review.subprocess, "run"))
        self.which = self.enterContext(patch.object(review.shutil, "which", return_value="sarvam.exe"))
        self.agent = AsyncMock()
        self.sdk = Mock()
        self.sdk.AsyncSamvaadAgent.return_value = self.agent
        self.enterContext(patch.dict(sys.modules, {
            "sarvam_conv_ai_sdk": self.sdk,
            "sarvam_conv_ai_sdk.messages": Mock(),
            "sarvam_conv_ai_sdk.messages.types": Mock(),
            "pydantic": Mock(),
        }))

    def tearDown(self):
        self.assertNotIn(SECRET, self.out.getvalue())

    def test_default_never_opens_audio_or_an_agent(self):
        self.assertEqual(voice.main([str(self.path)]), 0)
        self.assertEqual(review.main([str(self.path)]), 0)
        self.sdk.AsyncDefaultAudioInterface.assert_not_called()
        self.which.assert_not_called()
        self.run_cli.assert_not_called()
        self.assertIn("Local rehearsal", self.out.getvalue())
        self.assertIn("Local preview", self.out.getvalue())

    def test_correct_denominators_and_no_identifiers(self):
        rows = review.read_book(self.path)
        self.assertEqual(review.summary(rows), {
            "solved_boards": 2, "first_fix_count": 1, "first_fix_percent": 50.0,
            "probes": {"A": {"correct": 0, "predictions": 0},
                       "B": {"correct": 1, "predictions": 2},
                       "C": {"correct": 2, "predictions": 2}},
        })
        self.assertNotIn(SECRET, repr(rows))
        self.assertNotIn(SECRET, review.prompt(rows))

    def test_voice_sends_latest_board_only_and_stops(self):
        self.assertEqual(voice.main([str(self.path), "--start"]), 0)
        config = self.sdk.InteractionConfig.call_args.kwargs
        self.assertEqual(config["sample_rate"], 16000)
        self.assertEqual(config["app_id"], "a1")
        self.assertRegex(config["user_identifier"], r"^viva_[0-9a-f]{20}$")
        self.assertEqual(config["agent_variables"], {
            "board_spec": "3.6 V supply, 470 ohm resistor",
            "probe_results": "B predicted 3.6 V and measured 3.6 V, C predicted 0 V and measured 0 V",
            "repair_result": "replaced the resistor, current 3.40 mA",
        })
        self.sdk.AsyncDefaultAudioInterface.assert_called_once_with(input_sample_rate=16000)
        self.agent.start.assert_awaited_once()
        self.agent.wait_for_connect.assert_awaited_once_with(timeout=10.0)
        self.agent.wait_for_disconnect.assert_awaited_once()
        self.agent.stop.assert_awaited_once()

    def test_voice_failure_stops_without_disclosing_error_details(self):
        self.agent.wait_for_connect.side_effect = RuntimeError(SECRET)
        self.assertEqual(voice.main([str(self.path), "--start"]), 1)
        self.agent.stop.assert_awaited_once()
        self.agent.wait_for_disconnect.assert_not_awaited()

    def test_missing_key_and_unsafe_agent_id_fail_closed(self):
        del os.environ["SARVAM_VOICE_API_KEY"]
        os.environ["SARVAM_COWORK_AGENT_ID"] = "--help"
        self.assertEqual(voice.main([str(self.path), "--start"]), 1)
        self.assertEqual(review.main([str(self.path), "--send"]), 1)
        self.sdk.AsyncDefaultAudioInterface.assert_not_called()
        self.run_cli.assert_not_called()

    def test_cli_sends_only_computed_aggregate_via_stdin(self):
        self.run_cli.return_value.stdout = (
            '{"type":"text"}\n{"type":"done","final_output":"Practice at B."}\n'
        )
        self.assertEqual(review.main([str(self.path), "--send"]), 0)
        self.run_cli.assert_called_once()
        args, kwargs = self.run_cli.call_args
        self.assertEqual(args[0], ["sarvam.exe", "agents", "run", "ag_Test-123", "-"])
        self.assertIs(kwargs["shell"], False)
        self.assertTrue(kwargs["check"])
        self.assertNotIn(SECRET, repr(kwargs))
        self.assertNotIn(str(self.path), repr(kwargs))
        self.assertEqual(json.loads(kwargs["input"].splitlines()[-1]),
                         review.summary(review.read_book(self.path)))
        self.assertIn("Practice at B.", self.out.getvalue())

    def test_partial_reply_and_timeout_are_not_retried(self):
        self.run_cli.return_value.stdout = '{"type":"delta","text":"partial"}'
        self.assertEqual(review.main([str(self.path), "--send"]), 1)
        self.run_cli.side_effect = subprocess.TimeoutExpired("sarvam", 75, output=SECRET)
        self.assertEqual(review.main([str(self.path), "--send"]), 1)
        self.assertEqual(self.run_cli.call_count, 2)

    def test_malformed_books_rejected_before_network(self):
        bad = [
            [], [NEWEST] * 21, [None],
            [{**NEWEST, "fault": "led"}],
            [{**NEWEST, "attempts": ["led"]}],
            [{**NEWEST, "attempts": ["resistor", "resistor"]}],
            [{**NEWEST, "attempts": [SECRET, "resistor"]}],
            [{**NEWEST, "tests": NEWEST["tests"][:1]}],
            [{**NEWEST, "tests": NEWEST["tests"] * 2}],
            [{**NEWEST, "actual": {**NEWEST["actual"], "lit": 1}}],
            [{**NEWEST, "actual": {**NEWEST["actual"], "current": 9.09}}],
        ]
        for key, value in [("predict", False), ("actual", "0"), ("node", SECRET),
                           ("actual", 2), ("node", "B"), ("predict", 1.5)]:
            row = deepcopy(NEWEST)
            row["tests"][1][key] = value
            bad.append([row])
        for data in [json.dumps(x) for x in bad] + ['[{"a":1,"a":2}]', "[]" + " " * review.MAX_BYTES]:
            self.path.write_text(data, encoding="utf-8")
            self.assertEqual(review.main([str(self.path), "--send"]), 2)
            self.assertEqual(voice.main([str(self.path), "--start"]), 2)
        self.sdk.AsyncDefaultAudioInterface.assert_not_called()
        self.run_cli.assert_not_called()

    def test_unseen_board_variants_and_half_up_rounding(self):
        board = deepcopy(OLDER)
        board.update(supply=3.3, resistance=680, fault="supply", attempts=["supply"],
                     tests=[{"node": "A", "actual": 0, "predict": 3.3}],
                     actual={"A": 3.3, "B": 3.3, "C": 2, "current": 1.91, "lit": True})
        self.assertTrue(review.parse_board(board).first_fix)
        board.update(fault="link", attempts=["link"], tests=[
            {"node": "A", "actual": 3.3, "predict": 3.3},
            {"node": "B", "actual": 0, "predict": 2},
        ])
        self.assertEqual(review.parse_board(board).fault, "link")


if __name__ == "__main__":
    unittest.main()
