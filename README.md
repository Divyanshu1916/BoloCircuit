# BoloCircuit

**Why is the LED dark?** First-year electronics students may know Ohm’s law and still struggle to decide where to put the probe. BoloCircuit is a browser-based practice lab where they make a prediction, test it with a virtual multimeter, and explain which reading changed their mind.

Sarvam Year-End Hackathon 2026 · Learn a New Skill · Divyanshu Kumar, DIT University

[Open the public lab](https://bolocircuit-sarvam-lab.onrender.com) · [Watch the 75-second demo](https://bolocircuit-sarvam-lab.onrender.com/demo.html) · [Download the MP4](https://raw.githubusercontent.com/Divyanshu1916/BoloCircuit/main/public/BoloCircuit-Demo-Narrated.mp4) · [Live walkthrough](https://bolocircuit-sarvam-lab.onrender.com/demo.html#live-walkthrough) · [Watch the 20-second coaching update](https://bolocircuit-sarvam-lab.onrender.com/demo.html#coaching-follow-up)

## Try the judge walkthrough

The video combines the guided simulator walkthrough, a live Gemma 4 reply and the blind challenge. BoloCircuit uses eleven Sarvam products across the public lab and the two companion workflows below. Typed notes and the virtual meter remain available in local practice.

1. Open the public lab. The free Render instance may take a minute to wake.
2. Keep the default **Guided lab** board. Select **हिन्दी** and, when available, open **Speak or type your idea**. Record or type: “मुझे लगता है कि जंपर ढीला है। मैं पॉइंट बी मापना चाहता हूँ। वहाँ शून्य वोल्ट होना चाहिए।” Review and correct the transcript or suggested controls before measuring.
3. Compare a **0 V** prediction with the actual **5 V at B**. Two faults still fit. In connected mode, choose **Get a coaching question** and say or type what the reading suggests. Sarvam 105B uses the readings you have taken to ask a follow-up question. You choose the next probe and prediction. You can also go straight to **Test another point**. Measure **C**, then test **Flip LED**. The default board shows **9.09 mA** after the correct repair.
4. Explain your repair using the measured voltage. Ask the coach for feedback if available and **Save to lab book**. If voice or coaching is unavailable, choose a fault manually and type your explanation.
5. After saving, choose **Plan my next practice with Cowork** to get a 10-minute exercise from your aggregate lab counts. Then try **Blind challenge** and open **Lab book → Guided vs blind practice** to compare correct predictions and first-try repairs.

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

## Observed lab-book session

I completed four additional guided and blind repairs in the public app. The lab book showed six saved repairs total, including two already present. [Review the four-record session snapshot](docs/OBSERVED-LAB-BOOK-SESSION.md). The app’s own saved entries remain in browser local storage; this repository file is a reviewable snapshot, not a sync of that browser storage.

## Reproducible challenge

| Step | Action | Observable result |
| --- | --- | --- |
| Predict | Choose Loose jumper. Press Continue. Choose B, then 0 V. | The app waits for a measurement. |
| Test | Press Measure. | B is 5 V. The jumper conducts. Two of the four faults remain. |
| Separate | Test C with a 5 V prediction. | C is also 5 V. Only the reversed LED fits this single-fault model. |
| Repair | First reconnect the jumper. Then flip the LED. | The first change fails. The second lights the LED. C falls to 2 V and current becomes 9.09 mA. |
| Explain | Write or speak the evidence and save the entry. | The lab book preserves the first guess, readings, repair attempts and explanation. |
| Transfer | Choose the blind challenge. | A different fault, supply and resistance. The learner sets their own hunch, probe and voltage. Voice transcription remains available to record an idea. |

One board supports 4 causes × 4 source settings × 4 resistance values. These are 64 configurations of **one topology**. In either mode the readings must isolate a single cause before repairs unlock. Blind mode still tells you whether more evidence is needed. The lab book separates guided and blind practice using saved repairs and raw counts. Different boards can have different difficulty. A completed repair is recorded separately from the evidence estimate. Skipping the note stores only the metrics, without the written idea or explanation.

## Why use Sarvam?

| Product | Role in the interaction | Live evidence |
| --- | --- | --- |
| Saaras v4 | Turns a short code-mixed spoken prediction into editable text, with circuit terminology as key terms. | Live provider smoke test. |
| Sarvam 105B | Maps the learner’s claim to a fault hypothesis, proposed probe and predicted voltage. Chooses a follow-up question from valid options for this state. | Live provider smoke test. |
| Mayura | Translates the new coaching question to the requested Indian language. Static prompts stay available if translation fails. | Live provider smoke test. |
| Bulbul v3 | Reads a prompt or a follow-up aloud when the learner requests it. | Live provider smoke test. |
| Sarvam Prism | Independently estimates whether a final explanation cites measured evidence. The score can be absent and never determines a grade or a repair. | Live provider smoke test. |
| Token Factory (Gemma 4) | Offers a second explanation based on the learner’s note and measured values. | Public API response and browser walkthrough. |
| Dictate | Cleans a spoken lab note and offers the raw transcript for comparison. | Public microphone test and saved lab-book entry. |
| Document AI | Reads a worksheet image into a draft the learner can review and edit. | Public API test and browser worksheet preview. |
| Voice Agents | Runs a short spoken viva after the guided reversed-LED repair. | Sarvam test panel and project-owner confirmation of a completed public BoloCircuit call. |
| Content Studio | Dubs the 15-second field-guide recap in Hindi with the Ishita preset voice. | [Play the Hindi recap](https://bolocircuit-sarvam-lab.onrender.com/demo.html#field-guide-recap). The free export includes Sarvam’s watermark. [Workflow](docs/DUBBING.md) |
| Cowork | Turns aggregate lab-book counts into a 10-minute practice plan. Open **Lab book → Prepare a Cowork study plan** to generate a plan in the app when the server has Cowork access. The copy option works with a private Study Coach. | Live Render request returned a plan focused on B, with A correctly identified as untested. [Instructor workflow](docs/INSTRUCTOR.md#plan-a-follow-up-exercise-with-cowork) |

[Validation notes](docs/VALIDATION.md)

The model sees rated board values and only measurements already taken. The hidden fault stays out of the coaching payload. Structured answers have a fixed vocabulary, and the learner confirms proposed actions. Voltage, current and fault elimination come from deterministic code. A missing API response cannot change the circuit.

English plus Hindi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Marathi, Punjabi and Odia are selectable. Core exercise prompts, fault labels and repair choices are localised. Navigation, some measurement labels, comparison text and the field guide remain in English. Review technical translations with speakers of each language before claiming complete coverage.

## Deployment and data

- Put the **contents** of this project at the root of a repository. Verify that `.env` is ignored and the key is absent from files and history. Host the Node app as one web service. A static host only supports local practice.
- A [Render Blueprint](https://render.com/docs/infrastructure-as-code) is included. Connect the repository, inspect the selected plan, and supply `SARVAM_API_KEY` as a secret when prompted. Alternatively choose Node 24, build `npm test`, start `npm start` and health check `/api/status`. The server reads `PORT`. Use HTTPS outside localhost for microphone access.
- Test your public URL in a signed-out browser. Verify a fresh spoken turn, a typed fallback, the circuit and the blind challenge. Revisit the URL before demonstrating it.
- No accounts or app database. Up to 20 entries and language preference use browser local storage. Exported JSON can contain personal notes. Use **Lab book → Clear saved entries** on shared devices. The app does not save audio on disk. Requested audio and text are sent to the corresponding providers for processing. Use fictional examples and avoid private details.
- Defaults limit calls to 24 requests/minute per network peer, six active requests at once and 300 upstream calls per 24 hours per process. A reverse proxy may group visitors. Restarting or scaling bypasses a process-level budget. Apply upstream spending controls and edge rate limits before wider distribution. The proxy is for a bounded demo.

## Verification and limits

`npm test` runs offline simulation, localisation and HTTP tests with a mocked provider. The mock is installed only in tests. The browser never fabricates transcripts or AI answers. [Live checks](docs/VALIDATION.md) are separate. A local live smoke test returned successful responses from Saaras, Sarvam 105B, Mayura, Bulbul and Prism on retry. It uses fixed examples and synthetic audio. Public microphone quality, playback and phone behavior require separate browser checks.

This educational DC model assumes ideal wiring, one failure, weak pull-downs and a fixed 2 V LED drop. Real parts and unconnected nodes can behave differently. This software is not a hardware repair procedure. Read [model and truth table](docs/PHYSICS.md) and [API details](docs/APIS.md).

## Source map

- `public/engine.js` holds the deterministic model. `public/board.js` draws the board, probe and meter with SVG.
- `public/app.js` handles the experiment, language switch, lab book and coaching controls. `public/speech.js` handles audio conversion, playback and network requests.
- `public/languages.js` contains 22 strings for each of 11 locales. `public/fonts` contains the bundled font subsets and SIL Open Font Licenses.
- `server.mjs` serves only public assets and a small same-origin API. `sarvam.mjs`, `worksheet.mjs` and `voice-agent.mjs` hold the provider adapters.
- `tests/` and `tools/live-check.mjs` cover local correctness and optional provider checks respectively.

Developed with AI assistance for research, implementation and testing. All measurements shown are simulated. No student outcomes are claimed.



### Optional second explanation (Token Factory)

After repairing the board, type an explanation citing a meter reading. In connected mode, select **Get a second explanation · Gemma 4**. This sends the note, language and circuit readings through the server to Gemma 4. The response appears separately from the student's note. Closing it returns to the original note.

Provider-boundary tests use mocked replies. A live API call through the public Render deployment returned a Gemma 4 explanation using the guided lab’s 5 V reading and 9.09 mA result. The browser walkthrough also returned a Gemma 4 reply and recorded Token Factory under successful Sarvam calls in the lab book. The 75-second demo includes the live Gemma 4 reply. The button makes one request with a 220-output-token limit. [Token Factory pricing](https://docs.sarvam.ai/api/token-factory)

### Dictate a lab-book note

After the repair, open **Speak or get feedback**, record your explanation, and review the editable draft before keeping it. The app shows the raw transcript when it differs. If cleanup is unavailable, the raw words remain editable. If the microphone or request fails, you can type the note.

Render sends each recording to Sarvam once using its server-side key. The recording limit is 22 seconds in the browser. At the published pay-as-you-go rate of ₹0.50 per minute, a full recording costs about ₹0.18. A live Render request returned a clean, editable note from a short synthetic audio sample on 27 December 2026. A public browser microphone test also saved the dictated note and logged Dictate under successful calls. [Dictate pricing](https://docs.sarvam.ai/api/getting-started/pricing)

### Import a worksheet with Document AI

Open the text or voice dialog and expand **Read a worksheet with Document AI**. Use a JPEG or PNG up to 1 MiB. Select **Read selected image**, review the extracted text, then choose **Add draft to note** to edit it. Upload only your own cropped exercise with personal details removed. You can type the readings manually if the import fails.

Each explicit upload submits one Document AI Parse job to the server-side API. On pay as you go, Parse costs ₹0.50 per page. A public Render API test extracted all five lines from a sample PNG, including the 5 V reading and 9.09 mA result. A public browser test also showed the extracted worksheet in the review draft, including the 5 V reading. [Document AI pricing](https://docs.sarvam.ai/doc-ai/resources/pricing)

### Optional spoken viva with Sarvam Voice Agents

BoloCircuit Viva v3 asked both questions in Sarvam’s Voice Agents test panel. The public Render status endpoint has reported `voiceViva: true`, confirming configuration. The project owner reported completing the spoken viva from the public BoloCircuit app. For the guided reversed-LED repair, the **Start spoken viva** button appears when all four Voice Agents settings in `.env.example` are set as Render environment variables. The public app uses Sarvam’s Web SDK through a single server-side session route pinned to v3; the Voice Agents workspace API key remains on Render. The learner can return to typing at any time.

The demo server allows two session starts per UTC day per running instance. Sarvam bills pay-as-you-go calls in one-minute increments at ₹3.50 per minute. [Voice Agents pricing](https://docs.sarvam.ai/voice-agents/pricing)
