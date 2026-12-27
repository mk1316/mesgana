# Testing the app

**1. `bun run test`** takes about 10 seconds and needs no phone. It checks the wording marks, order and chorus of all 325 hymns, along with search, navigation, saving and sharing. It can't tell whether a word matches the printed book.

**2. `bun run test:plan`** lists what still needs testing on a phone, and why. A section counts as passed until a file its screens use changes, so most changes need only a few sections.

```sh
bun run test:plan                               # what is left
bun run test:plan start audio                   # begin a section and show its steps
bun run test:plan pass audio
bun run test:plan fail audio "keeps playing after leaving the hymn"
bun run test:plan all                           # start fresh, before a release
```

Results are saved in `e2e/results/progress.json` after every section, with how long each took. If a run is cut off, run `test:plan` again and carry on with what it lists.

Mark a section passed only on a build made from the current files. Test one platform per results file: for an iPhone, set `E2E_RESULTS=e2e/results/iphone.json`.

**3. `e2e/device.sh`** has shortcuts for driving an Android phone or emulator. They wait for the screen instead of sleeping, and turn animations off and back on.

Never send a real feedback message from a test: turn on aeroplane mode first.

When you add a screen, add it to `e2e/sections.ts`. A test fails if you forget.
