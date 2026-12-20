# NodeCheck

**Find the mistake in a node equation before solving the entire circuit.**

NodeCheck is a browser-based practice tool for DC nodal analysis. Enter one Kirchhoff’s current law (KCL) equation per node. It checks your algebra, highlights likely mistakes on the circuit and can show a worked solution with a current balance for each node.

![Two-node circuit with a 12 V supply, four resistors and a 1 A source. The current through R3 depends on both unknown voltages.](docs/two-node.svg)

## Try it in a minute

Download or clone the project, extract it if needed and open **[index.html](index.html)** in a modern browser. Everything runs locally. No build, account, API key or internet connection is required.

On the first circuit, try these two equations.

| Node | Equation |
| --- | --- |
| V₁ | `(V1-12)/2 + V1/8 + (V1-V2)/4 = 0` |
| V₂ | `(V2-V1)/4 + V2/2 = 1` |

Select **Check equations**. The voltages are **V₁ = 8 V** and **V₂ = 4 V**. The shared 4 Ω resistor carries 1 A from V₁ to V₂.

Now replace `(V1-V2)/4` in the first equation with `V1/4`. The checker highlights R₃ because its far end connects to V₂. Treating it as ground drops an important term.

## Practice features

- Six circuit layouts, from a voltage divider to a three-node network with two independent sources.
- Editable parameters, randomised exercises, reference current arrows, zoom and pan.
- Three hints per node. A worked solution shows the KCL setup, simplification, elimination, substitution and branch-current checks.
- Feedback for missing or repeated branches, sign errors, incorrect ground assumptions, swapped rows and malformed input.
- Keyboard support, light and dark themes, and progress saved in browser storage when available. Equations and custom values last for the current page session.

## What counts as correct?

Reordering terms, changing sides, clearing fractions and reversing every current are all fine. The first equation above can also be written as `7V1 - 2V2 = 48` or `(12-V1)/2 = V1/8 + (V1-V2)/4`.

The parser supports exact fractions, finite decimals, parentheses, implicit multiplication such as `2V1`, and the operators `+ - * /`. Use `V1`, `V_1` or `V₁`. Names like `R1`, `VS1` and `I1` refer to the component magnitudes. Read the polarity and arrow direction from the diagram. Omit units in the input. If no equals sign is present, NodeCheck assumes the expression sums to zero.

Each input must be a nonzero scalar multiple of the KCL row for its node. A different linear combination of the rows can solve the same system without showing that particular node’s balance. Keep repeating fractions exact. The parser treats `0.333` and `1/3` as different values.

## Scope

This first release covers resistive DC circuits with grounded independent sources in the supplied layouts. It does not parse photographs, arbitrary netlists, nonlinear devices, AC phasors or transient circuits. Hints use rule-based comparisons. More than one mistake can lead to the same algebra, so a highlighted branch is a suggestion to investigate.

## Run the tests

With Node.js 18 or newer, run the following from the project root.

```sh
npm test
```

The suite uses the built-in Node test runner. It compares all six layouts with hand-derived equations and voltages, checks exact current conservation across 180 additional value sets and exercises the parser and diagnostics. No package installation is needed.

## Project map

| File | Purpose |
| --- | --- |
| [src/linear.js](src/linear.js) | Fraction arithmetic, expression parser, row equivalence and elimination |
| [src/circuits.js](src/circuits.js) | Topologies, branch equations, diagnostics and sign conventions |
| [src/drawing.js](src/drawing.js) | Interactive SVG schematics and previews |
| [src/app.js](src/app.js) | Workspace, hints, settings, solution steps and progress |
| [src/style.css](src/style.css) | Responsive layout and themes |
| [tests](tests) | Regression tests for the model, parser and diagrams |

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the circuit format and manual checks.

## License

The project code and original illustrations use the [MIT License](LICENSE). Bundled DM Sans fonts retain their [SIL Open Font License](assets/fonts/OFL.txt).
