# VerifyScript contracts

This branch adds VerifyScript contracts to World Monitor. Check them with VerifyScript 0.0.24:

```sh
npm ci --ignore-scripts
npm run verify
```

The check verifies 314 functions and methods and ends with no diagnostics. It takes about six minutes.

The contracts cover the folders `src/utils`, `src/shared` and `shared`. They describe scores, distances, coordinates, time windows, evidence badges, cache keys, languages, limits of texts and the validation of input. The other folders of the project have no contracts.

`verifyscript.tsconfig.json` lists the checked files. `verifyscript-types/runtime.d.ts` stands in for the application runtime, which one of the files imports. No verified function calls it. A `@requires` clause names the inputs that a proof covers. Nothing checks the callers that have no contract.

`node --import tsx --test verifyscript.test.mjs` calls more functions of the same folders with generated inputs. These tests prove nothing.
