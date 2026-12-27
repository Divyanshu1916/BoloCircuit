# BoloCircuit API

Run `npm start` on Node 22.13 or newer. The server serves `public/` and same-origin API requests. Give the server a `SARVAM_API_KEY` through an environment variable or a private `.env` beside `server.mjs`. Restart after changing it. Without a key the local simulation still works.

## Browser contract

`GET /api/status` returns `{live, products}` and includes `voiceViva: true` when the spoken-viva settings are present. These describe configuration and available routes. They do not test provider access. The JSON, audio and image routes below accept POST.

| Path | Body | Result |
| --- | --- | --- |
| `/api/transcribe` | Raw `audio/wav`, 16 kHz mono 16-bit PCM, 44-byte header, ≤25 seconds | `{transcript, language}` with detected language or `unknown` |
| `/api/coach` | `{text, lang, stage, context}` | `{hypothesis, probe, expected, feedback, evidence}` |
| `/api/translate` | `{text, lang}` with English input | `{text}` in the selected language. English passes through locally. |
| `/api/speak` | `{text, lang}` | `{audio}` with base64 WAV data |
| `/api/secondExplanation` | `{text, lang, stage: "explain", context}` with at least one reading, the repair and restored current | `{text}` from Gemma 4 |
| `/api/dictate` | Same WAV format as `/api/transcribe` | `{transcript, raw, degraded, language}` |
| `/api/worksheet` | Raw `image/png` or `image/jpeg`, up to 1 MiB, plus the `X-Practice-Language` header | `{text}` extracted by Document AI |

The Voice Agents SDK uses the dedicated same-origin session GET route in `voice-agent.mjs`. Render uses server-side configuration to request a signed URL for BoloCircuit Viva v3. The browser starts the session only after the learner chooses **Start call**.

Text accepts 1–600 characters. Locales are `en-IN`, `hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `pa-IN` and `od-IN`.

Example prediction

```json
{
  "text": "शायद jumper खुला है। B पर देखना है।",
  "lang": "hi-IN",
  "stage": "predict",
  "context": { "supply": 5, "resistance": 330, "readings": { "A": 5 } }
}
```

The expected voltage is a proposed control setting, either 0, 2, the nominal supply, or null. The student can correct it before measuring. Include only measured points A, B and C in volts. The nominal supply is in volts and resistance in ohms. At `explain`, add the chosen `repair` and restored `current` in mA. The server rejects a hidden fault field.

## What each model does

| Official reference | How BoloCircuit uses the call |
| --- | --- |
| [Saaras](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) | `saaras:v4` with `codemix` and electronics key terms keeps English technical terms alongside Indian scripts. |
| [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions) | A strict JSON schema extracts the learner's stated hypothesis (`supply`, `link`, `resistor`, `led` or `unknown`), next probe (`A`, `B`, `C` or `unknown`) and a follow-up question ID. The server supplies the English question text and observed voltages. The model has no control over the board. |
| [Sarvam Prism](https://docs.sarvam.ai/api-reference/decisions/systemone) | At `explain`, an independent yes/no question estimates whether the learner cited a matching measurement. `evidence` ranges from 0 to 1. It is a model estimate, never a grade or proof of understanding. It is `null` on prediction or when Prism is unavailable. |
| [Mayura](https://docs.sarvam.ai/api-reference/text/translate-text) | `mayura:v1` renders English feedback in the chosen language with colloquial wording. |
| [Bulbul](https://docs.sarvam.ai/api-reference/text-to-speech/convert) | `bulbul:v3` reads the text with a [language-specific speaker](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/bulbul-v3-best-practices). |

## Verification and deployment

Run `node --test tests/server.test.mjs` to exercise local HTTP with mocked Sarvam responses. The tests check request and response contracts for every locale. They cannot establish real speech quality or translation accuracy. With a valid key and balance, try the Hindi example, review its transcript, listen to translated feedback and explain a repair using two actual readings. Check provider usage separately.

The server holds requests in memory and does not persist recordings or transcript bodies. Live requests send the relevant data to Sarvam. Use non-sensitive examples. Set up HTTPS for microphone use beyond localhost, preserve the incoming Host header and keep secrets outside `public/`.

Errors use `{error}`. Check inputs for 400, 413, 415 and 422. A 429 may mean local or provider limits. A 503 signals a missing key. For 502 or 504, check credentials, credits and provider availability.

The default limits are 24 API requests per minute per network peer, six concurrent API requests and 300 attempted provider calls in a 24-hour window. Explanations normally use two calls. Adjust `API_PER_MINUTE` and `SARVAM_DAILY_LIMIT` in the environment. A proxy may pool users. Limits reset on restart and each server has its own counter. Public deployments should also use a host-level limit and monitor [credit usage](https://docs.sarvam.ai/api/getting-started/pricing).
