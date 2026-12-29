import { paperBehind } from './paper';

/** How the browser tests of a preview are going. GitHub writes it beside the page, in `tests.json`. */
export interface TestReport {
  /** The build it is about. */
  build: string;
  state: 'testing' | 'passed' | 'failed';
}

const WORDS = { testing: 'Still testing', passed: 'All tests passed', failed: 'A test failed' };
const NEWER = 'Newer preview: tap to load';
/** Seconds between looks at the report. */
const EVERY = 30;

/** What the tag says on a page made by `build`, or null for a report that makes no sense. */
export function wordsFor(report: Partial<TestReport> | null, build: string): string | null {
  if (!report?.build || !report.state || !(report.state in WORDS)) return null;
  return report.build === build ? WORDS[report.state] : NEWER;
}

/** Only on previews: a slip that says whether the tests have finished. Without a report there is no slip. */
export function addTestTag(parent: HTMLElement, build: string): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tag';
  button.hidden = true;
  parent.append(button);
  paperBehind(button, 'slip');

  const look = async () => {
    try {
      // GitHub keeps files for ten minutes, unless the address is a new one.
      const answer = await fetch(`tests.json?at=${Date.now()}`, { cache: 'no-store' });
      const words = answer.ok ? wordsFor(await answer.json(), build) : null;
      // A bad moment on the network is no news.
      if (words === null) return;
      button.hidden = false;
      if (button.textContent !== words) button.textContent = words;
    } catch {
      // The next look may work.
    }
  };
  button.addEventListener('click', () => {
    // Otherwise the space bar would press it again.
    button.blur();
    if (button.textContent === NEWER) location.reload();
    else void look();
  });
  void look();
  setInterval(look, EVERY * 1000);
}
