# BoloCircuit recording guide

This is the script for recording a fresh walkthrough with Hindi speech and coaching. The [published video](https://bolocircuit-sarvam-lab.onrender.com/demo.html) shows the guided repair, a live Gemma 4 reply and the blind challenge. It links to the current hands-on walkthrough.

Record on the public HTTPS deployment with a fresh browser session. Allow the service to wake and test the mic before recording. Use the default guided board (5 V, 330 Ω) and keep Hindi selected for the full guided run. Some controls are in English. Show their actual labels and keep the real transcript and coach reply visible.

| Time | Screen and zoom | Narration / caption |
| --- | --- | --- |
| 0–7 s | Show the dark LED and virtual meter. | “A first-year student can know Ohm’s law and still wonder where to put the probe.” Caption: **Where should I measure?** |
| 7–20 s | Choose हिन्दी. Open the idea dialog, record and stop. Zoom into the actual editable transcript. Correct B or 0 V if needed. | Say into the mic: “मुझे लगता है कि जंपर ढीला है। मैं पॉइंट बी मापना चाहता हूँ। वहाँ शून्य वोल्ट होना चाहिए।” Caption: **My guess: loose jumper, 0 V at B** |
| 20–28 s | Submit the transcript. Zoom into the actual coach reply. Tap Listen and leave room for a short audible excerpt if playback succeeds. | Caption: **Hindi coaching question**. Add **Bulbul playback** only if the live Bulbul response plays. |
| 28–38 s | Select B and 0 V as the prediction. Measure and zoom in on the reading. | “I expected zero. B reads five volts, so the loose-jumper guess doesn’t fit this board.” Caption: **B: predicted 0 V · measured 5 V** |
| 38–51 s | Measure C. Test Reconnect jumper, then Flip LED. Zoom from the dark LED to the lit LED and current. | “C also reads five. Reconnecting the jumper changes nothing. Flipping the LED restores current.” Caption: **C: 5 V → Flip LED → 9.09 mA**. Show the unsuccessful repair before the successful one. |
| 51–64 s | Open the explanation dialog. Speak, review the transcript and request feedback. Zoom into the Prism line if it appears. | Say: “मरम्मत से पहले C पर पाँच वोल्ट थे। LED पलटने के बाद 9.09 मिलीऐम्पियर करंट बहा।” Caption, if shown: **Prism checks for cited evidence**. |
| 64–70 s | Save to the lab book, then start a blind challenge. | “Now I try a different fault with no candidate list.” Caption: **Blind challenge** |
| 70–75 s | Hold the public URL in large text. | “Try BoloCircuit.” Caption: **bolocircuit-sarvam-lab.onrender.com** |

Trim only waiting time and retain the actual input and output. Keep the board, meter, transcript and reply legible on a phone. If voice or a provider fails, capture the real typing fallback, caption it as typing, and leave unsupported voice claims out of the final cut.

## Review before publishing

- Open the video sharing link signed out. Check captions and audio on laptop and phone.
- Verify that the transcript came from an actual recording and that the video shows any correction to it.
- Verify that Hindi stays selected, the coaching reply is visible, and audio matches the prompt.
- Check the sequence: B prediction 0 V, actual B 5 V, C 5 V, wrong repair, correct repair, restored current.
- Verify that any displayed Prism score is described as an evidence estimate. Leave its number off the caption unless it matches the recording.
- Check that the end card URL opens and no credentials or private details are visible.
