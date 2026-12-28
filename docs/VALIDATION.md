# How to verify BoloCircuit

## Automated checks

Run `npm test` from the root. Node's built-in test runner starts temporary loopback servers and substitutes a provider only inside the tests. No key, speech or credits are needed. The checks cover the meter truth table, combinations of measured points, the correct fix, wrong repairs, language dictionaries, request validation, rate limits and provider response handling. A passing run says nothing about live transcription quality.

## Guided and blind browser regression check

The local Chromium check exercised the full guided repair, a subsequent blind repair, the guided-versus-blind lab-book comparison and reload persistence at 320, 390 and 1280 pixels. It checked keyboard focus after probe selection and a failed repair. The guided feedback still cited B when a later reading at A agreed with the original hunch. The blind idea dialog accepted notes without exposing the coaching action. The in-app Cowork call used a fixture response and the check verified that the outgoing body contained counts only. The live provider check is recorded separately below.

## Before showing the Sarvam mode

With your private server key set, run `npm run smoke:live`. This optional test makes real, billable API requests. It sends a built-in Hindi sentence to Bulbul and the resulting synthetic WAV to Saaras. It separately tests 105B, Mayura and Prism on fixed prediction and explanation examples. It does not save audio or your key. It checks model access and response shape. A human still needs to check whether the words and technical terms sound right. Do not treat this as a user pilot.

| Test with the app open | Expected result |
| --- | --- |
| Select Hindi and press Listen | You hear the prompt in Hindi. Confirm Bulbul is listed in the footer. |
| Say “Jumper ढीला है, मैं B check करूँगा, zero volts आएँगे” | Review the raw edited text. Ask the coach. Verify the proposed fault, B and zero before measuring. Wrong extraction is a finding. |
| Change the proposed value | The real meter must still await a click. The comparison uses the learner’s final selection. |
| Say “I don’t think the jumper is loose” | A negated guess should stay unselected. Correct it manually and record the failure if needed. |
| Switch between a selected Indian language and English | Existing measurements persist. Only the dynamic English follow-up needs translation. |
| Decline the microphone | Typed input and the four local choices remain available. |
| Compare “I fixed it” with a true voltage explanation | Observe each independent evidence estimate. Neither can change the restored current. |
| Start a blind challenge | No candidate list or tutor hints while solving. A new board always changes the previous fault, supply and resistance. |
| Disconnect the provider | Ask for coaching, then keep the note without AI. The local simulation still finishes. |

## Live integration evidence

The original five models (Saaras, Sarvam 105B, Mayura, Bulbul and Sarvam Prism) returned live responses in the model smoke test. The public browser confirmed the Gemma 4 second explanation, microphone dictation and worksheet preview. The project owner reported completing the spoken viva from BoloCircuit after testing the agent in Sarvam’s dashboard. These are functional checks with sample inputs. The hosted demo video shows the simulator and the live Gemma 4 step.

Content Studio completed a live Hindi dub of the 15-second field-guide recap with a single Ishita preset voice. The downloaded MP4 decoded successfully and is playable in the public field-guide recap. A live Cowork Playground test sent sample aggregate counts for two solved boards. The private Study Coach identified B as the weakest tested probe (1 of 2) and treated A as untested. After refining the coach’s instructions, the retest measured B and C before recommending Flip LED for the guided board. The public Render endpoint also returned a plan for two solved sample boards. It prioritised B (1 of 2 correct), reported C as 2 of 2 correct and left A untested. See the [instructor workflow](INSTRUCTOR.md#plan-a-follow-up-exercise-with-cowork) for setup.

To verify the hosted build, open `/api/status` for configured capabilities, then `/demo.html` to play or seek in the MP4. The status route does not spend credits or place a call.

## Pilot with classmates

Get consent for a short practice session. Use a participant code. Keep no names, audio or screenshots of personal details. Let the participant pick a language, predict, probe, repair and explain one guided board. Then let them handle one unseen board alone. Record the attempt even if they do not finish. Do not coach in the blind round.

Use `pilot-template.csv`. Log correct voltage predictions / predictions made, first repair success, unique points used, seconds to solve, manual corrections to the proposed control settings and whether the explanation quoted a relevant measurement. Compare the playback to the actual readings. Report denominators and individual failure examples. A small convenience sample is a usability check. It cannot establish that the product caused a change in learning.

For provider feedback, retain only non-sensitive examples, the model and locale, the steps taken, what was expected, what happened and how often. Remove secrets. A bad first guess by the learner is different from a transcription or extraction error.

