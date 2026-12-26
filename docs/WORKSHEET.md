# Bring a worksheet into the lab

An electronics student may already have a prediction on paper. **Document AI** reads a photo of that prediction into an editable draft. The learner still chooses the probe, checks the reading and decides what to repair.

## Try one note

1. Start the app with a server-side `SARVAM_API_KEY` that has Document AI access and credits.
2. On a blank sheet, write “I think the jumper is loose. I expect zero volts at B.” For a Hindi test, try “जम्पर ढीला है। B पर शून्य वोल्ट मिलेंगे।” Use the matching practice language.
3. Crop to just that note. Remove names, student IDs, location metadata and any other private details. Choose a single JPEG or PNG of **1 MiB or less**.
4. Import the worksheet. The image goes to Sarvam for optical character recognition (OCR). Upload only material you have permission to share. Each new upload can consume credits.
5. Compare the draft with the photo. Check **B** versus **8**, **0** versus **O**, decimal points and units. Correct any mistakes before using the text. A draft can be cut off at 600 characters.

If the import fails, type the prediction and continue the experiment. OCR can misread handwriting and cannot validate a circuit diagram.

## How it works

The browser sends the image bytes to `POST /api/worksheet` with the image MIME type and `X-Practice-Language` set to an app locale. A successful response contains only a `text` field. The server processes the bytes in memory. The app can save a note in the browser if the learner chooses to keep it. Sarvam handles the uploaded image under its own data policies.

| Step | Implementation |
| --- | --- |
| Check the input | Verify the media type, size, file markers and language. These checks catch common file mistakes. They do not fully decode images. |
| [Start Parse](https://docs.sarvam.ai/api-reference/doc-ai/job/parse) | Send a single file with a generated name, the selected [language](https://docs.sarvam.ai/doc-ai/parse/languages-and-handwriting), mixed text, JSON output and `sarvam-vision-v1`. |
| [Poll the job](https://docs.sarvam.ai/api-reference/doc-ai/job/status) | Reuse the returned job ID on the fixed Sarvam API host. Respect the provider’s retry interval. Stop on failure, a partial job, a timeout or cancellation. |
| [Read the result](https://docs.sarvam.ai/doc-ai/parse/response-format) | Accept a single complete page for the matching job. Sort text blocks by reading order and flatten table cells into editable plain text. |

The server reserves **10 requests** from its local allowance per import. The maximum is one submission, eight status checks and one [JSON result](https://docs.sarvam.ai/api-reference/doc-ai/job/results). It stops waiting after 27 seconds. Status and result requests use the same fixed host. The app ignores returned URLs and blocks redirects. It never retries the image submission automatically. Cancelling the wait does not guarantee cancellation of a job already accepted by Sarvam.

## Check without credits

Run `node --test tests/worksheet.test.mjs` from the project root. The suite substitutes network responses to test language handling, reading order, error handling and the request budget. It never sends an image. An actual worksheet import still needs a separate live check with a server key.
