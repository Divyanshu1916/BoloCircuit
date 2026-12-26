# BoloCircuit

**Why is the LED dark?** Make a prediction in your own language, measure a virtual circuit and explain which reading changed your mind. Then find a different fault without hints.

Sarvam Year-End Hackathon 2026 · Learn a New Skill · Divyanshu Kumar, DIT University

## Try the project

[Open the public practice lab](https://bolocircuit-dit.workspace-027574.chatgpt.site) · [Watch the narrated demo](public/BoloCircuit-Demo-Voiceover.mp4) · [Sarvam resources](public/resources.html)

The public preview currently runs the circuit simulator in local practice mode. The AI integrations require a server configured with a Sarvam API key. The code paths have offline tests with mocked provider responses. Live access, model availability, and speech quality have not yet been verified with a Sarvam key.

## Run locally

Use Node.js 24, or 22.13 and above. No npm dependencies, database or build step are required.

```sh
npm test
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Windows users can also double-click `Start-Windows.cmd` and keep that window open. For local practice alone, opening `public/index.html` directly in a modern browser also works. File-based storage can vary by browser. Use the server for a consistent origin.

### Run the Sarvam coach

1. Create a key in [Sarvam Indus](https://indus.sarvam.ai/key-management). Keep it private. This demo uses API credits.
2. From the project folder run `Copy-Item .env.example .env` in Windows PowerShell, or `cp .env.example .env` in macOS/Linux. Do this once. Put the value after `SARVAM_API_KEY=` in `.env` and save. Make sure Windows did not append `.txt`.
3. Run `npm run smoke:live` to send a fixed Hindi example to the five products. This opt-in command can make six requests. It checks real model access separately from the free test suite. Review the Hindi output and the extracted point and voltage. It does not test your microphone.
4. Start or restart `npm start`. On the workbench, choose हिन्दी, then **Speak or type your idea**. Click **Record**, speak for a few seconds, stop, review the transcript and choose **Ask the coach**. A computer without a mic can use the text box.
5. Try “मुझे लगता है jumper ढीला है। मैं B मापना चाहता हूँ। B पर zero volts होने चाहिए।” Look for a loose jumper, B and 0 V. Correct any mistaken interpretation before measuring. Press the speaker on a question to hear it. After the repair, ask for feedback on your explanation.

“Local practice” means the built-in simulation and translated exercises are available. “Sarvam configured” means the server has a key and budget. It cannot verify your key until a model answers. The footer lists successful products during an attempt. Device speech can be used locally when a matching installed voice is available.

## Reproducible challenge

| Step | Action | Observable result |
| --- | --- | --- |
| Predict | Choose Loose jumper. Press Continue. Choose B, then 0 V. | The app waits for a measurement. |
| Test | Press Measure. | B is 5 V. The jumper conducts. Two of the four faults remain. |
| Separate | Test C with a 5 V prediction. | C is also 5 V. Only the reversed LED fits this single-fault model. |
| Repair | First reconnect the jumper. Then flip the LED. | The first change fails. The second lights the LED. C falls to 2 V and current becomes 9.09 mA. |
| Explain | Write or speak the evidence and save the entry. | The lab book preserves the first guess, readings, repair attempts and explanation. |
| Transfer | Choose the blind challenge. | A different fault, supply and resistance. No candidate list, field guide or diagnosis hints while solving. |

One board supports 4 causes × 4 source settings × 4 resistance values. These are 64 configurations of **one topology**. In either mode the readings must isolate a single cause before repairs unlock. Blind mode still tells you whether more evidence is needed. A completed repair is recorded separately from the evidence estimate. Skipping the note stores only the metrics, without the written idea or explanation.

## Why use Sarvam?

| Product | Role in the interaction |
| --- | --- |
| Saaras v4 | Turns a short code-mixed spoken prediction into editable text, with circuit terminology as key terms. |
| Sarvam 105B | Maps the learner’s claim to a fault hypothesis, proposed probe and predicted voltage. Chooses a follow-up question from valid options for this state. |
| Mayura | Translates the new coaching question to the requested Indian language. Static prompts stay available if translation fails. |
| Bulbul v3 | Reads a prompt or a follow-up aloud when the learner requests it. |
| Sarvam Prism | Independently estimates whether a final explanation cites measured evidence. The score can be absent and never determines a grade or a repair. |
| Dictate | Turns a spoken explanation into an editable note and retains the raw transcript for comparison. |
| Token Factory | Uses Gemma 4 to choose a follow-up viva question, with the answer calculated by the circuit model. |
| Document AI | Optionally extracts a worksheet image into a draft for the learner to review. |
| Content Studio | An optional instructor command submits the bundled demo for Hindi dubbing with a preset voice. This incurs usage and needs separate execution. |
| Voice Agents | An optional instructor script connects to a configured voice tutor and shares selected simulated readings. |
| Cowork | An optional instructor script can send aggregate practice counts to an existing accessible Cowork agent. |

The model sees rated board values and only measurements already taken. The hidden fault stays out of the coaching payload. Structured answers have a fixed vocabulary, and the learner confirms proposed actions. Voltage, current and fault elimination come from deterministic code. A missing API response cannot change the circuit.

English plus Hindi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Marathi, Punjabi and Odia are selectable. Core exercise prompts, fault labels and repair choices are localised. Navigation, some measurement labels, comparison text and the field guide remain in English. Review technical translations with speakers of each language before claiming complete coverage.

## Deployment and data

- Put the **contents** of this project at the root of a repository. Verify that `.env` is ignored and the key is absent from files and history. Host the Node app as one web service. A static host only supports local practice.
- A [Render Blueprint](https://render.com/docs/infrastructure-as-code) is included. Connect the repository, inspect the selected plan, and supply `SARVAM_API_KEY` as a secret when prompted. Alternatively choose Node 24, build `npm test`, start `npm start` and health check `/api/status`. The server reads `PORT`. Use HTTPS outside localhost for microphone access.
- Test your public URL in a signed-out browser. Verify a fresh spoken turn, a typed fallback, the circuit and the blind challenge. Revisit the URL before demonstrating it.
- No accounts or app database. Up to 20 entries and language preference use browser local storage. Exported JSON can contain personal notes. Use **Lab book → Clear saved entries** on shared devices. The app does not save audio on disk. Requested audio and text are sent to the corresponding providers for processing. Use fictional examples and avoid private details.
- Defaults limit calls to 24 requests/minute per network peer, six active requests at once and 300 upstream calls per 24 hours per process. A reverse proxy may group visitors. Restarting or scaling bypasses a process-level budget. Apply upstream spending controls and edge rate limits before wider distribution. The proxy is for a bounded demo.

## Verification and limits

`npm test` runs offline simulation, localisation and HTTP tests with a mocked provider. The mock is installed only in tests. The browser never fabricates transcripts or AI answers. [Live checks](docs/VALIDATION.md) are separate. The development run did not use a live Sarvam key. Voice Agents and Cowork additionally require separately configured accounts and agents. The Content Studio dub has not been generated. See [instructor tools](docs/INSTRUCTOR.md), [worksheet import](docs/WORKSHEET.md) and [dubbing](docs/DUBBING.md).

This educational DC model assumes ideal wiring, one failure, weak pull-downs and a fixed 2 V LED drop. Real parts and unconnected nodes can behave differently. This software is not a hardware repair procedure. Read [model and truth table](docs/PHYSICS.md) and [API details](docs/APIS.md).

## Source map

- `public/engine.js` holds the deterministic model. `public/board.js` draws the board, probe and meter with SVG.
- `public/app.js` handles the experiment, language switch, lab book and coaching controls. `public/speech.js` handles audio conversion, playback and network requests.
- `public/languages.js` contains 22 strings for each of 11 locales. `public/fonts` contains the bundled font subsets and SIL Open Font Licenses.
- `server.mjs` serves public assets and a same-origin API. `api.mjs` validates and limits requests, while `sarvam.mjs` and `worksheet.mjs` call the provider.
- `tests/` and `tools/live-check.mjs` cover local correctness and optional provider checks respectively.

Developed with AI assistance for research, implementation and testing. All measurements shown are simulated. No student outcomes are claimed.

