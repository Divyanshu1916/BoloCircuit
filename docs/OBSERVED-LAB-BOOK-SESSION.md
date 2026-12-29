# Observed BoloCircuit lab-book session

This file records four repair attempts completed in the public app on 29 December 2026. These are app-generated simulated circuit readings from one browser session, not real hardware measurements or evidence from separate students. The app stores lab-book entries in browser local storage; this file is a repository snapshot of the four attempts so they can be reviewed alongside the source.

| # | Mode and fault | Circuit and readings | Repair and result |
|---|---|---|---|
| 1 | Guided · Reversed LED | 5 V supply, 330 Ω resistor. A, B and C each read 5 V before repair. | Flip LED. It lit; current was 9.09 mA. Note: “A, B and C all measured 5 V before repair, showing the LED was blocking current. Flipping the LED brought C to 2 V and restored 9.09 mA.” |
| 2 | Blind · Loose jumper | 3.3 V supply, 470 Ω resistor. A read 3.3 V; B and C read 0 V. The first hunch was open resistor. Replacing the resistor did not fix the circuit; reconnecting the jumper did. | Reconnect jumper. It lit; current was 2.77 mA. Note: “A was 3.3 V, but B and C were 0 V. Reconnecting the jumper restored voltage and the LED lit.” |
| 3 | Guided · Reversed LED | 5 V supply, 330 Ω resistor. A, B and C each read 5 V before repair. | Flip LED. It lit; current was 9.09 mA. Note: “A, B and C all measured 5 V before repair, showing the LED was blocking current. Flipping the LED brought C to 2 V and restored 9.09 mA.” |
| 4 | Blind · Loose jumper | 3.3 V supply, 220 Ω resistor. A read 3.3 V; B read 0 V. The first hunch was open resistor. | Reconnect jumper. It lit; current was 5.91 mA. Note: “A measured 3.3 V while B measured 0 V, so voltage stopped at the jumper. Reconnecting it restored B to 3.3 V and the LED current to 5.91 mA.” |

The lab book displayed six total saved repairs after this session; four were completed during the session and two were already present. Its saved-repair summary showed three guided and three blind repairs in total. The data remains local to the browser unless the learner exports it or writes a separate copy like this one.
