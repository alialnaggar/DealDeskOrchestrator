/* The words of the home page and the run page. Draft wording: change it here, nowhere else.
   Plain data and two small functions; nothing here decides anything about a deal. */

export const HOME = {
  headline: 'Check a sales deal before it goes to approval',
  intro: 'Submit a deal. The system checks it against the company rules and tells you whether it can go to approval, and what to fix if it cannot.',
  button: 'Submit a new deal',
  steps: ['Submit a deal', 'Wait for the checks', 'Read the result'],
  listTitle: 'Deals already checked',
  listHint: 'Tap a deal to open its review package.',
  empty: 'No deals have been checked yet.',
  tabTitle: 'Deal Desk',
};

/* What each check looks at, in one plain sentence (shown under the title while that check is running). */
export const CHECK_LOOKS = {
  intake: 'Reads the deal record and makes sure it is complete and readable before any rule is applied.',
  configuration: 'Looks at whether the products, options and quantities on this deal can be sold together.',
  fulfillment: 'Looks at whether stock, capacity and delivery dates can support what the customer asked for.',
  pricing: 'Looks at the discounts and prices against the allowed limits, and at who has to approve them.',
  credit: 'Looks at the customer’s credit limit, overdue payments and payment terms.',
};
export const CHECK_NAME = {intake: 'Intake', configuration: 'Configuration', fulfillment: 'Fulfillment', pricing: 'Pricing', credit: 'Credit and payment terms'};

export const RUN = {
  eyebrowRunning: 'Live run',
  eyebrowDone: 'Result',
  crumbRunning: 'Running',
  crumbDone: 'Result',
  starting: 'The system is getting ready to run the checks.',
  repairTitle: 'the corrected deal',
  repairText: n => `The system built a corrected copy of the deal and is running every check on it again (repair round ${n}).`,
  skip: 'Skip to result',
  open: 'Open review package',
  openRecord: 'Open run record',
};

const who = name => (name ? name : 'the deal');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* Title and description while the run is going. `check` is the check running now (a key of CHECK_NAME), or null. */
export function runningWords(name, check, repair) {
  if (repair) return {title: `Checking ${who(name)}: ${RUN.repairTitle}`, text: RUN.repairText(repair)};
  if (!check) return {title: `Checking ${who(name)}`, text: RUN.starting};
  return {title: `Checking ${who(name)}: ${CHECK_NAME[check]}`, text: CHECK_LOOKS[check]};
}

/* Title and description when the run has ended. `o` is ready | needs_correction | cannot_confirm | failed | stopped. */
export function finishedWords(name, o) {
  const n = who(name);
  switch (o) {
    case 'ready': return {title: `${cap(n)} is ready for approval`, text: 'No check found a problem, so the deal can go to approval.'};
    case 'needs_correction': return {title: `${cap(n)} needs correction`, text: 'A check found a problem, so the deal cannot go to approval as it is.'};
    case 'cannot_confirm': return {title: `The system cannot confirm ${n}`, text: 'A check could not be completed with the data available, so it is not clear whether the deal can go to approval.'};
    case 'stopped': return {title: `The run for ${n} stopped early`, text: 'The run was stopped before it reached a result. This is a system matter, not a finding about the deal.'};
    default: return {title: `The run for ${n} failed`, text: 'The run stopped before it reached a result. This is a system problem, not a finding about the deal.'};
  }
}
