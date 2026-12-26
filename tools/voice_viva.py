"""Practise a spoken viva on your latest solved board. Only --start opens the microphone."""
import argparse
import asyncio
import json
import os
from pathlib import Path
import secrets
import sys

if __package__:
    from .cowork_review import read_book, required_id
else:
    from cowork_review import read_book, required_id

REPAIR = {"led": "flipped the LED", "resistor": "replaced the resistor",
          "link": "reconnected the jumper", "supply": "restored power"}


def variables(board):
    """Only measurements and fixed labels from the validated model reach the agent."""
    return {
        "board_spec": f"{board.supply} V supply, {board.resistance} ohm resistor",
        "probe_results": ", ".join(f"{node} predicted {guess} V and measured {actual} V"
                                   for node, guess, actual in board.readings),
        "repair_result": f"{REPAIR[board.fault]}, current {board.current:.2f} mA",
    }


async def viva(context):
    org_id = required_id("SARVAM_VOICE_ORG_ID")
    workspace_id = required_id("SARVAM_VOICE_WORKSPACE_ID")
    app_id = required_id("SARVAM_VOICE_APP_ID")
    api_key = os.environ.get("SARVAM_VOICE_API_KEY", "").strip()
    if not api_key:
        raise ValueError("Voice Agents key required")
    # Imported only for an explicitly requested microphone session.
    from pydantic import SecretStr
    from sarvam_conv_ai_sdk import (
        AsyncDefaultAudioInterface, AsyncSamvaadAgent, InteractionConfig, InteractionType,
    )
    from sarvam_conv_ai_sdk.messages.types import UserIdentifierType

    config = InteractionConfig(
        user_identifier_type=UserIdentifierType.CUSTOM,
        user_identifier="viva_" + secrets.token_hex(10),
        org_id=org_id, workspace_id=workspace_id, app_id=app_id,
        interaction_type=InteractionType.CALL, sample_rate=16000,
        agent_variables=context,
    )
    agent = AsyncSamvaadAgent(api_key=SecretStr(api_key), config=config,
                              audio_interface=AsyncDefaultAudioInterface(input_sample_rate=16000))
    print("Opening microphone for Sarvam Voice Agents. Press Ctrl+C to finish early.", flush=True)
    try:
        async with asyncio.timeout(120):
            await agent.start()
            await agent.wait_for_connect(timeout=10.0)
            await agent.wait_for_disconnect()
    finally:
        await asyncio.wait_for(agent.stop(), timeout=10.0)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("book", type=Path, help="A local BoloCircuit lab-book JSON export")
    parser.add_argument("--start", action="store_true",
                        help="Send board details and stream your microphone to a configured agent. "
                             "Requires consent and may incur charges.")
    args = parser.parse_args(argv)
    try:
        context = variables(read_book(args.book)[0])  # App prepends each new entry.
    except (OSError, ValueError, RecursionError, OverflowError):
        print("Cannot read a valid lab book. Export completed boards again.", file=sys.stderr)
        return 2
    print(json.dumps(context, indent=2))
    if not args.start:
        print("Local rehearsal. Which reading ruled out another fault? No microphone or network used.")
        return 0
    try:
        asyncio.run(viva(context))
        print("Voice session ended.")
        return 0
    except KeyboardInterrupt:
        print("Voice session interrupted.")
        return 130
    except TimeoutError:
        print("Connection or session timed out. Check session status in Voice Agents.", file=sys.stderr)
    except ImportError:
        print("Install the Voice Agents SDK with audio support. See docs/INSTRUCTOR.md.", file=sys.stderr)
    except Exception:
        # Provider exceptions can include a signed URL or key. Never print them.
        print("Could not complete the viva. Check audio, credentials and the committed agent "
              "in docs/INSTRUCTOR.md.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
