# How the virtual meter works

Every challenge starts with one fault. A dark LED tells you the outcome. The meter helps you locate the cause.

The circuit runs from the positive supply through **A**, a jumper, **B**, a resistor, **C** and a red LED to ground. Each test point is measured relative to the same ground. The displayed current is the current through the LED branch.

## Reference readings

Here **V** is the specified source voltage in volts and **R** is the series resistance in ohms. Challenge voltages are above 2 V.

| Board state | A (V) | B (V) | C (V) | LED current (mA) | Why |
| --- | ---: | ---: | ---: | ---: | --- |
| Missing supply (`supply`) | 0 | 0 | 0 | 0 | The rail has no source. |
| Open jumper (`link`) | V | 0 | 0 | 0 | The source reaches A and stops at the jumper. |
| Open resistor (`resistor`) | V | V | 0 | 0 | The jumper conducts. C has lost its path to the source. |
| Reversed LED (`led`) | V | V | V | 0 | The LED blocks forward current. With negligible current, the resistor drops essentially zero volts. |
| Working (`ok`) | V | V | 2 | 1000 × (V − 2) / R | The conducting LED holds C at its assumed forward voltage. |

For example, at **5 V and 330 Ω**, reading 5 V at C on a dark board leaves only the reversed LED among these four faults. Correct its polarity and C falls to 2 V. The resistor now drops 3 V, so the current is 1000 × 3 / 330 = **9.09 mA**. A voltage at C alone does not prove that current is flowing.

## A two-probe strategy

Measure B first. If B is zero, probe A. A zero there indicates the supply, while full voltage indicates the jumper. If B is at the rail, probe C. Zero at C indicates the resistor, while full voltage indicates the reversed LED. This strategy works under the one-fault assumption.

The candidate filter uses only the observations and the specified board parameters. It compares the measured points to each possible fault, keeping every match. An unmeasured point has no effect. An inconsistent set, such as A at zero and C at full voltage, returns no matches. The hidden fault and the language model have no vote in this calculation.

## Model limits

- The source and jumper are ideal. The LED has a fixed 2 V forward drop when conducting, blocks reverse current, and lights for any positive forward current. Below or at 2 V, a healthy board has C equal to the supply and no current.
- Each test point has an implicit weak pull-down to ground. This gives isolated nodes a defined zero after settling. For scale, a 10 MΩ pull-down at C with a 5 V source and 680 Ω resistor would cause a drop of about 0.00034 V across the resistor if the LED blocked current. The meter rounds to 0.01 V. The model neglects these small bias currents.
- A real unconnected node may float. A real LED has a variable forward drop, finite reverse rating and brightness that depends on current. This simulator omits breakdown, loading, tolerances, transients, shorts and multiple simultaneous faults. A disconnected LED could also look like a reversed LED on a physical board. The four diagnoses apply only to this virtual exercise.

## Reproducing the checks

Run `node --test tests/engine.test.mjs` from the project root. The test covers every combination of 3.3, 3.6, 4.5 and 5 V with 220, 330, 470 and 680 Ω. That gives 64 single-fault boards, 16 working boards and 512 subsets of fault measurements. It also checks repairs, numeric rounding and challenge generation.

The browser script exposes `globalThis.Bench`. For a fresh challenge, pass the **original faulty board** to `Bench.next`. It excludes that fault, voltage and resistance from the three independent draws. Store the returned board to replay that exact case. The solver is deterministic.

## Further reading

SparkFun explains [LED polarity](https://learn.sparkfun.com/tutorials/light-emitting-diodes-leds/how-to-use-them), [series current limiting](https://learn.sparkfun.com/tutorials/resistors/example-applications) and [why weak bias resistors give floating nodes a defined level](https://learn.sparkfun.com/tutorials/pull-up-resistors). The four-fault model and its numerical assumptions are specific to this exercise.
