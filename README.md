# Modular Closets site tester

Checks https://www.modularclosets.com every day at 8:00 AM New York time.

- **Run it now:** Actions > Daily site check > Run workflow
- **See results:** open a run for the pass/fail table; download `site-check-report` at the bottom for screenshots
- **Change what is checked:** edit the PAGES and BUTTONS lists in `tests/site.spec.js`

It never checks out, places orders or submits contact forms. The browser identifies itself as
`ModularClosetsSiteTester/1.0`, which can be allowed in the site's bot protection.
