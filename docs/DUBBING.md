# Hindi field-guide recap with Content Studio

BoloCircuit includes a [15-second English recap](../public/BoloCircuit-Field-Guide-Recap.mp4) that shows the 5 V reading at C with the LED off, the unsuccessful jumper repair, and the LED lighting after it is flipped. Use the one-time Content Studio Dubbing job to prepare a Hindi edition for learners. Playback of a reviewed dub does not start a new job.

The native Content Studio workflow completed one English-to-Hindi job for **Bolo Circuit Field Guide Recap** with one speaker and the Ishita preset. The downloaded MP4 contains H.264 video and AAC audio, runs for 15 seconds and decodes successfully. The free Studio export carries the vendor watermark and is published alongside the English source in the [public field-guide recap](https://bolocircuit-sarvam-lab.onrender.com/demo.html#field-guide-recap). The CLI below has mocked API test coverage.

## Generate and review a Hindi edition

1. Open the repository on a computer with Node.js 22.13 or newer. Set `SARVAM_API_KEY` in the ignored local `.env` or in your process environment. The key needs access to the Dubbing API.
2. Check the [Sarvam pricing page](https://docs.sarvam.ai/api/getting-started/pricing). One 15-second clip into one language is about ₹10 at the ₹40/minute standard API rate, excluding tax. The command uploads only the bundled 15-second MP4.
3. Run the checks first, then explicitly start one job.

```sh
npm test
npm run dub:recap -- --confirm
```

The command creates one English-to-Hindi Dubbing job with automatic MP4 and WebVTT exports. It selects the preset Ishita voice, sets the speaker count to one, and requires the provider to confirm that cloning is disabled before uploading. The secret key goes only to the Sarvam job API. The separate media transfer uses Sarvam's signed links.

Review `BoloCircuit-Field-Guide-hi.mp4` and `BoloCircuit-Field-Guide-hi.vtt` in the new `exports/hindi-…/` directory. Check the speech and captions against the board, especially point C, 5 V, the failed jumper repair and the successful LED flip. Add the reviewed pair to `public/` and link the Hindi player from the field-guide recap section of `public/demo.html`.

If processing or downloading times out, look for **BoloCircuit Hindi field-guide recap** in Content Studio. A local timeout can leave the remote job running. Download completed exports from that job before considering another run. [Dubbing lifecycle](https://docs.sarvam.ai/creative/api/dubbing/job-lifecycle)
