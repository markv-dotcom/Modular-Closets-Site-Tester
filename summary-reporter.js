// Writes a pass/fail table onto the GitHub run page.
const fs = require('fs');
class SummaryReporter {
  onBegin(config, suite) { this.suite = suite; }
  onEnd() {
    const file = process.env.GITHUB_STEP_SUMMARY;
    if (!file) return;
    const clean = (s) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 300);
    const icon = { expected: '✅ Pass', unexpected: '❌ Fail', flaky: '⚠️ Passed on retry', skipped: '⏭️ Skipped' };
    const rows = this.suite.allTests().map((t) => {
      const last = t.results[t.results.length - 1];
      const notes = [...new Set((last?.annotations || t.annotations).map((a) => a.description).filter(Boolean))];
      if (t.outcome() === 'unexpected' && last?.error) notes.unshift(last.error.message || '');
      return `| ${icon[t.outcome()]} | ${t.parent.project().name} | ${clean(t.title.replace('@mobile', ''))} | ${clean(notes.join('; '))} |`;
    });
    fs.appendFileSync(file, `## Modular Closets site check\n\n| Result | Device | Check | Notes |\n|---|---|---|---|\n${rows.join('\n')}\n`);
  }
}
module.exports = SummaryReporter;
