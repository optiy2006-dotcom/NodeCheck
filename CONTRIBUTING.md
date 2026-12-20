# Contributing to NodeCheck

The best bug reports include a specific circuit, its component values, the exact equations entered, the expected result and what appeared instead. Check that the issue also occurs with a fresh copy of the project.

## Development

Open `index.html` directly or serve the repository root with a static server. Refresh the browser after changing source files. Run `npm test` with Node.js 18 or newer before proposing a change.

## Add a circuit

1. Add a specification to `library` in `src/circuits.js`. Choose a unique `id` so progress can be tracked. Use positive component magnitudes between 0.1 and 999.9 with at most one decimal place.
2. Each column is `[x, topNode, leg, link]`. The x coordinate refers to a 700-unit SVG. The leg connects the top rail to ground. The optional link is a horizontal resistor to the next column. Omitting it connects the adjacent columns with a wire, so both need the same top node.
3. Use consecutive integers starting at 1 for unknown nodes and names such as `VS1` for known supplies. A voltage source’s top node and leg share its name. The current source points up from ground. For a negative supply, list its name in `reversed` and verify the diagram and KCL separately.
4. Include all component names in `defaults`. Keep the layout within three unknown nodes and place supplies at the ends of the rail. Ensure labels fit at the maximum permitted value.
5. Add a hand-derived integer equation and exact voltage fixture for each unknown in `tests/circuits.test.js`. Avoid generating expected answers with the system being tested.
6. Check the library card, component editor, hint sequence and worked solution in both themes. Update the circuit count and examples in the README when needed.

## Review checklist

- Put all outgoing currents on one side of the equation. Current entering a node contributes a negative term. Verify each shared resistor has opposite signed currents at its two ends.
- Check one valid rearrangement, one deliberately missing branch, a reversed sign and malformed input.
- Verify small and large component values. Open the expanded display, pan a zoomed circuit and return to the original view.
- Use the keyboard to edit values, submit equations, open a dialog and close it with Escape.
- Keep all of the application’s resources local. Avoid dependencies that would require a network connection to practise.
