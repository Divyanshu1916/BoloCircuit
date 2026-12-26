# Hindi walkthrough with Sarvam Content Studio

An instructor can make a Hindi version of the 45-second English demonstration for a class. This optional command runs locally, outside the web app. It sends only the bundled [narrated video](../public/BoloCircuit-Demo-Voiceover.mp4) to the [Content Studio Dubbing API](https://docs.sarvam.ai/creative/api/dubbing/overview). It cannot take a student recording, custom path or remote URL as input.

**Status.** The automated checks use fake network responses. No Hindi dub has been generated or verified in this release. The existing English narration does not demonstrate a Sarvam dubbing call.

## Before running

1. Use a supported Node.js installation and open the repository root. Verify that you have permission to upload the walkthrough and localise its narration.
2. Check the [current rate and plan limits](https://docs.sarvam.ai/creative/api/dubbing/overview#pricing). One confirmed run can spend credits on 45 seconds of video for one target language. A repeated run creates another job.
3. Put `SARVAM_API_KEY` in your local, ignored `.env` file or set it in the environment. Obtain a key from [Indus](https://indus.sarvam.ai/key-management). Keep the key out of commands, screenshots and commits.
4. First run the offline tests with `node --test tests/dub-demo.test.mjs`. When you are ready to upload and pay for the job, run the following command once.

```sh
npm run dub:demo -- --confirm
```

The command saves `BoloCircuit-hi.mp4` and `BoloCircuit-hi.srt` in a fresh `exports/hindi-…/` directory. The directory is ignored by Git, and the app does not publish these files. Open the video in a player that can load the adjacent subtitles. Have a Hindi speaker check the timing, test points B and C, the 5 V and 2 V readings, and the second board’s 3.6 V reading. The English labels and captions already burned into the video remain visible.

## How the job runs

| Stage | What the command verifies |
| --- | --- |
| [Create](https://docs.sarvam.ai/api-reference/creative-agents-dubbing/create-dub) | Checks the source size and hash, then requests English to Hindi with video and SRT exports. Automatic export stays on. |
| [Choose a preset](https://docs.sarvam.ai/creative/api/dubbing/how-to/choose-a-voice) | Sets one speaker, `voice_id: "ishita"` and `voice_cloning: false`. The command stops before upload unless the service explicitly confirms that cloning is off. |
| [Upload and start](https://docs.sarvam.ai/api-reference/creative-agents-dubbing/start-dub) | Uploads the MP4 to the signed destination, then starts that one job. Only the job API receives the key. |
| [Wait for both files](https://docs.sarvam.ai/creative/api/dubbing/job-lifecycle) | Polls every five seconds. Once dubbing completes, each export must separately report completion and supply a current download link. Signed addresses are never printed. |

## If something stops

The command stops after 120 polling rounds or ten minutes, with a 30-second limit per request. It rejects redirects, unexpected signed-link hosts, videos over 32 MiB, captions over 1 MiB and files without the expected MP4 or SRT markers. Signed transfers accept HTTPS links with a signature on Sarvam’s media paths or Azure Blob storage. A future change to the provider’s storage format can legitimately stop the transfer.

**Check the existing job in Content Studio before rerunning.** A local timeout or download error does not cancel processing. Look for *BoloCircuit Hindi walkthrough* and review available exports there. If the source video changes, review it and update the pinned file size and SHA-256 in the tool and its tests before opting in again.
