# Tests

[Back to the README](../README.md)

The pages need no build step, but the repository has browser tests that run on every pull request.

They serve the pages from the repository, as the live site does, and open each page in headless Chromium, Firefox and WebKit and check that it loads without errors, fits a 390px phone screen without scrolling sideways, rejects a bad import without touching saved data, still loads when the browser blocks storage, and keeps its links and Related tools panel complete.

They also check that each tool page still shows its example's headline figures, so a change to a calculation is noticed.

Because each page is a single file with its own copy of the shared helpers, styles and dialog, a further check fails when one copy drifts from the others, so a fix made on one page is made on all of them.
