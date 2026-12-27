# Instructor follow-ups

These optional tools run on an instructor’s computer and start in local preview mode. The hosted spoken viva has its own [Voice Agents integration](../README.md#optional-spoken-viva-with-sarvam-voice-agents). The Cowork CLI needs workspace access and has been tested with simulated replies. The browser handoff was exercised with sample counts in the native Cowork Playground.

## Rehearse without an account

Use Python 3.11 or later. Solve a board in BoloCircuit, finish the explanation step, then open **Lab book** and select **Export lab book**. Keep the downloaded JSON outside the repository. It can contain personal notes. Use a synthetic example for your first run.

From the repository root, replace the path in each command with the actual local path. Windows users can substitute `py -3.11` for `python` if needed.

```sh
python tools/voice_viva.py "../BoloCircuit-lab-book.json"
python tools/cowork_review.py "../BoloCircuit-lab-book.json"
python -B -m unittest discover -s tests -p test_instructor.py
```

The first preview shows the latest board and an oral practice question. The second prints the exact teaching prompt and counts it would submit. Neither requires a network, microphone, SDK, CLI or credentials.

The reader accepts a UTF-8 JSON array of 1–20 solved boards in their exported order, newest first. It checks the supply and resistance against the workbench choices, validates unique probes and possible predictions, requires readings that identify one fault, and checks the repair sequence and restored circuit. The input limits are 512 KiB and 2,048 repair attempts per board. The tools discard notes, names, dates, locale and other unrelated fields. Export files are editable, so validation shows consistency with the simulator rather than proof of individual performance.

## Spoken viva with Sarvam Voice Agents

Use this for a short oral follow-up on the newest repair. Obtain permission from the speaker before opening a mic. Keep other people out of earshot. A live session sends microphone audio to Sarvam. Review the agent’s recording, transcript and retention settings first.

1. In [Voice Agents](https://docs.sarvam.ai/voice-agents/quickstart), prepare a dedicated tutor with a supported language and no external actions. Add three text [input variables](https://docs.sarvam.ai/voice-agents/build/variables-personalization) called `board_spec`, `probe_results` and `repair_result`. Insert them with the canvas variable picker. Commit the agent version. The SDK uses the latest committed version.
2. For the tutor instructions, try the text below. Use the variable picker for each `@` reference.
3. Install PortAudio for your operating system, then install the [Python SDK with microphone support](https://docs.sarvam.ai/voice-agents/deploy/sdks/python) in a virtual environment with `python -m pip install "sarvam-conv-ai-sdk[all]"`. Use a working microphone and speakers or a headset.
4. Set `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, `SARVAM_VOICE_APP_ID` and `SARVAM_VOICE_API_KEY` in the current process environment using your [Voice Agents settings](https://docs.sarvam.ai/voice-agents/settings/api-key). These tools do not load the Node server’s .env file. Never commit keys or pass them on the command line.
5. Review the preview. When the speaker is ready, start one session.

> Coach a learner on a simulated LED circuit. The board is @board_spec. Before the repair, @probe_results. After the repair the learner @repair_result. Ask which reading challenged their first prediction. Let them answer before asking what would happen if resistance doubled. Compare their reasoning with the measurements. Do not ask for personal information, give real wiring instructions or award a grade. End the call after the second answer.

```sh
python tools/voice_viva.py "../BoloCircuit-lab-book.json" --start
```

The [SDK](https://pypi.org/project/sarvam-conv-ai-sdk/) receives the three preview fields, a new random session identifier and the configured agent identifiers. Its audio interface streams 16 kHz mono audio. The script does not save recordings or transcripts. The provider may retain session data. Press Ctrl+C to stop. The client requests shutdown after two minutes, including connection time. On timeout, check the provider dashboard before trying again.

## Plan a follow-up exercise with Cowork

For in-app generation on the Node deployment, set `SARVAM_COWORK_AGENT_ID` to the ID of your dedicated Cowork Study Coach. The server uses `SARVAM_COWORK_KEY` if set, otherwise `SARVAM_API_KEY`. The key must be able to run the coach in its workspace. Use a coach configured for text replies with tool access disabled. The server creates a fresh session for each request and sends only the counts shown on screen. `SARVAM_COWORK_DAILY_LIMIT` defaults to six attempts per server process per day. Select **Generate with Cowork** to get the plan in the lab. If the button is unavailable or the request fails, use the copy option below.

For the copy workflow, open **Lab book → Prepare a Cowork study plan**. Review the counts and copy the request. Open Indus Cowork, select **BoloCircuit Study Coach** if you have access to it, or create your own using the instructions below. Paste the request into the coach. The browser builds the request locally and shares it only when you submit it in Cowork. Do not paste the full lab-book export.

For the CLI workflow, use a dedicated, pre-existing [Indus Cowork](https://www.sarvam.ai/indus-cowork) tutor that you can access. Availability is restricted. Configure it to answer only in text, with no connected apps, tools, triggers or external actions. The [official command reference](https://docs.sarvam.ai/managed-agents/cli/commands) allows the run command for visible Cowork agents. The script uses the agent ID that you verify in Cowork. Confirm the ID in Cowork before sending. A generic Managed Agent does not demonstrate Cowork use.

Install the [official Sarvam CLI](https://docs.sarvam.ai/managed-agents/cli/install) with Node.js 18 or later. In a terminal without an existing `SARVAM_API_KEY` override, run the following.

```sh
npm install -g @sarvam/cli
sarvam login
sarvam whoami
sarvam agents list
```

Set `SARVAM_COWORK_AGENT_ID` to your dedicated tutor’s ID in the process environment. Verify the active profile and workspace. The script uses the stored CLI login. Both tools accept IDs of up to 128 letters, digits, underscores or hyphens, starting with a letter or digit.

A typical two-board preview reports one successful first repair out of two (50%), one correct B prediction out of two, and two correct C predictions out of two. A with no predictions is untested. Counts describe solved attempts on one device. They do not measure unique learners or learning gains. Small groups can still be identifiable. Use only approved, non-sensitive practice records.

```sh
python tools/cowork_review.py "../BoloCircuit-lab-book.json" --send
```

Only the fixed lesson request and the computed counts and percentage are sent as message text. The command passes the request over standard input to `sarvam agents run <agent-id> -`. It does not attach the file, pass the notes, create agents or change agent settings. It displays the final teaching suggestion from the [completion event](https://docs.sarvam.ai/managed-agents/features/streaming-and-events). Review the returned 10-minute plan against the circuit model. The CLI timeout is 75 seconds. If no reply is confirmed, check the remote session before retrying to avoid duplicate charges.

### Cowork study-coach instructions

> Build a 10-minute electronics practice plan from the aggregate prediction and first-repair counts I give you. Use only the simulated BoloCircuit lab. Ask the learner to predict, measure, and explain a disagreement. Never infer ability from a small number of boards. Keep the output in chat and use no tools, connected apps, schedules, or other external actions.

Use a workspace with Cowork access. Sarvam publishes [workspace plan prices](https://www.sarvam.ai/indus-cowork/plans). Check your workspace allocation or hackathon access before running the agent.
