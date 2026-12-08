/* The ONE translation table of the console: every technical code the console can show -> [a short plain phrase, a one-line meaning].
   Only the display changes. The stored package, the engine and the AI wording stay exactly as they are, and the original
   code or text stays one click away in a small "details" fold. A code that is not in the table is shown as it is, never blank.
   Keys: a code as the backend writes it; "rule:<NAME>" for the name part of a rule id such as PR-DE-DISCOUNT-CAP
   (the region part DE or EG is turned into Germany or Egypt). Each entry sits on one line: tests read the keys. */

import {api} from './api.js';
import {esc} from './util.js';

export const LABELS = {
  /* findings of the four checks */
  'compatibility_rule_failed': ['Product combination not allowed', 'A rule of the product catalogue says these products or options cannot be sold together as quoted.'],
  'installation_ineligible': ['Installation not possible here', 'Installation is requested for a line that cannot be installed at the destination.'],
  'service_coverage_or_date_unsupported': ['Service not offered here', 'A service line is not offered at the destination, or not for the requested date.'],
  'requested_date_not_supported': ['Goods cannot arrive by the requested date', 'The earliest confirmed arrival is later than the date the customer asked for.'],
  'requested_activation_date_not_supported': ['Service cannot start by the requested date', 'The earliest confirmed activation is later than the date the customer asked for.'],
  'supply_or_capacity_shortfall': ['Not enough stock or capacity', 'Stock, parts or workshop time do not cover the quantity, and no confirmed supply covers the rest.'],
  'partial_delivery_requires_customer_acceptance': ['Part of the order arrives later', 'Part of the quantity is delivered in a later slice that the customer must accept.'],
  'compatibility_rule_unknown': ['A configuration rule could not be checked', 'The system could not evaluate a product configuration rule.'],
  'installation_eligibility_missing': ['No installation rule for this destination', 'There is no installation eligibility rule for this product at the destination.'],
  'service_coverage_missing': ['No service coverage rule for this destination', 'There is no service coverage rule for this service at the destination.'],
  'fulfillment_evidence_missing': ['Stock or capacity record too old or missing', 'The stock or workshop record is older than 24 hours or missing, so supply cannot be confirmed.'],
  'delivery_evidence_missing': ['No confirmed arrival date', 'No arrival date can be confirmed because the supporting record is too old, missing or short.'],
  'digital_confirmation_missing': ['Provider capacity not confirmed', 'No confirmed provider capacity covers the full contract term.'],
  'margin_floor_missing': ['No margin floor for this product category', 'Finance has not set a minimum margin for the product category, so the margin cannot be judged.'],
  'credit_commitments_stale': ['Customer commitment figure too old', 'The customer\u2019s unbilled-commitment figure is older than 7 days.'],
  'digital_offer_not_binding': ['Provider offer is not binding', 'The provider\u2019s offer is not a binding commitment.'],
  'supply_or_production_not_committed': ['Missing quantity not covered by committed supply', 'The rest could only come from a register supplier, which is not a commitment.'],
  'production_supported_not_reserved': ['Can be built, but nothing is reserved', 'Current parts and workshop time support the build, but nothing has been reserved for it.'],
  'stock_two_locations': ['Ships from more than one warehouse', 'The line is covered from the stock of more than one warehouse.'],
  'product_inactive_or_not_sellable': ['Product is not sold (data problem)', 'A product on the deal is inactive or not sellable: a data problem, not a business answer.'],
  'configured_bom_missing_or_ambiguous': ['Parts list missing or unclear (data problem)', 'The parts list of a configured product is missing or ambiguous: a data problem.'],
  'unsupported_fulfillment_mode': ['Delivery method not supported (data problem)', 'A product has a fulfillment mode the system does not handle: a data problem.'],
  'fulfillment_status_unsupported': ['Delivery status not supported (data problem)', 'A line has a fulfillment status the system does not handle: a data problem.'],
  'assembly_cost_disagreement': ['Assembly cost records disagree (data problem)', 'Two cost records of an assembled product disagree: a data problem.'],

  /* rule ids: the name after the region */
  'rule:CONTRACT-CHANGES': ['Contract changes need legal review', 'Changing contract terms needs approval from Legal Counsel.'],
  'rule:DELIVERY-LATE': ['Later delivery needs approval', 'Delivery after the requested date needs approval from a Sales Director.'],
  'rule:DISCOUNT-CAP': ['Discount above the maximum', 'The discount on a line is above the highest discount the region allows.'],
  'rule:MARGIN-NONPOSITIVE': ['Sold at or below cost', 'The margin on a line is zero or negative.'],
  'rule:MARGIN-SHORTFALL': ['Margin below the category minimum', 'The margin on a line is below the floor for its product category.'],
  'rule:DIRECTOR': ['Discount needs Sales Director approval', 'The discount is above the routine level and needs a Sales Director.'],
  'rule:VP': ['Discount needs VP Sales approval', 'The discount is above the Sales Director level and needs the VP Sales.'],
  'rule:MARGIN-EXCEPTION': ['Margin slightly under the minimum: VP approval', 'The margin is a little under the floor, which the VP Sales may approve.'],
  'rule:VALUE-DIRECTOR': ['Deal value needs Sales Director approval', 'The deal value is above the routine level and needs a Sales Director.'],
  'rule:VALUE-VP': ['Deal value needs VP Sales approval', 'The deal value is above the Sales Director level and needs the VP Sales.'],
  'rule:CREDIT-CAP': ['Credit exposure above the maximum', 'The customer\u2019s exposure is further over the credit limit than the region allows.'],
  'rule:OVERDUE-AR': ['Overdue invoices above the allowed share', 'The customer\u2019s overdue invoices are above the allowed share of the credit limit.'],
  'rule:PAYMENT-CAP': ['Payment terms longer than allowed', 'The payment term is longer than the longest the region allows.'],
  'rule:CREDIT-EXCEPTION': ['Credit slightly over the limit: Finance approval', 'The exposure is a little over the credit limit, which the Finance Director may approve.'],
  'rule:PAYMENT-EXCEPTION': ['Long payment terms: Finance approval', 'The payment term is longer than usual, which the Finance Director may approve.'],
  'rule:FLOOR': ['Minimum margin of the product category', 'The lowest margin allowed for the category of a product.'],
  'rule:ROUTINE': ['Routine approval', 'A deal inside every limit still needs the routine sales approval.'],
  'rule:CFG': ['Product configuration rule', 'A rule of the product catalogue about which products and options go together.'],

  /* intake codes */
  'not_json': ['The file is not valid JSON', 'The submitted file could not be read as JSON.'],
  'required': ['A required field is missing', 'A field the deal must have is empty or absent.'],
  'wrong_type': ['A field has the wrong type or format', 'A value is not the kind of value the field expects.'],
  'unknown_customer': ['Customer not found', 'The customer is not in the company data.'],
  'unknown_product': ['Product not found or not sold', 'A product is not in the company data or is not sold.'],
  'unknown_option': ['Option not offered', 'An option is not offered for that product.'],
  'unknown_destination': ['Destination not served', 'The destination is not one the company serves.'],
  'date_in_past': ['Requested date already passed', 'The requested date is before the business date.'],
  'bad_terms': ['Commercial term not allowed', 'A commercial term is outside what the rules allow.'],
  'licence_months': ['Contract term does not fit the licence', 'The contract term does not fit the billing unit of a licence line.'],

  /* how the repair loop ended */
  'passed': ['A corrected deal was found', 'A corrected copy of the deal passes every check.'],
  'no_safe_alternative': ['No safe change found', 'The system found no safe change that fixes the deal.'],
  'repeated_candidate': ['The same correction came up twice', 'The repair loop built the same corrected copy twice and stopped.'],
  'loop_limit': ['Repair limit reached', 'The repair loop used its 5 rounds without a deal that passes every check.'],
  'candidate_run_failed': ['A corrected copy could not be checked', 'A corrected copy failed to run through the checks, so the loop stopped.'],
  'not_started': ['No repair needed', 'The repair loop did not start.'],

  /* outcomes and run states */
  'ready_for_approval': ['Ready for approval', 'Every check passed; the deal can go to the approvers.'],
  'needs_correction': ['Needs correction', 'A check failed; the deal must be changed before approval.'],
  'cannot_confirm': ['Cannot confirm', 'A fact is missing or too old, so the system cannot say yes or no.'],
  'completed': ['Finished', 'The run reached an outcome.'],
  'run_failed': ['Run failed', 'A system problem stopped the run; this is not a finding about the deal.'],
  'intake_rejected': ['Rejected at intake', 'The file had problems, so no check ran.'],

  /* checks and their results */
  'configuration': ['Configuration', 'Checks that the products and options fit together and can be installed or served at the destination.'],
  'fulfillment': ['Fulfillment', 'Checks that stock, parts and capacity can deliver by the requested date.'],
  'pricing': ['Pricing', 'Checks discounts, margins and the approval levels for them.'],
  'credit': ['Credit and payment terms', 'Checks the customer\u2019s credit exposure, overdue invoices and payment terms.'],
  'pass': ['Pass', 'Nothing blocks this deal in this check.'],
  'pass_approval_needed': ['Pass, approval needed', 'The check passed, but someone has to approve an exception.'],
  'fail': ['Fail', 'The check found a problem that must be corrected.'],
  'unknown': ['Cannot confirm', 'The check could not be completed because a fact is missing or too old.'],
  'not_assessed': ['Not assessed', 'An earlier check stopped the chain, so this one did not run.'],

  /* changes the system builds and actions for other teams */
  'add_line': ['Add a product line', 'A rule requires another product, so a line is added.'],
  'reduce_quantity': ['Reduce the quantity', 'The quantity on a line is lowered to what can be supplied.'],
  'set_price': ['Change the unit price', 'The price on a line is changed.'],
  'set_advance_payment': ['Change the advance payment', 'The share paid in advance is changed.'],
  'set_payment_days': ['Change the payment days', 'The payment term is changed.'],
  'switch_option': ['Switch the option', 'An option on a line is replaced by another one.'],
  'set_requested_date': ['Move the requested date', 'The requested delivery date is changed.'],
  'source_shortfall': ['Source the missing quantity', 'Procurement is asked to find the missing quantity.'],
  'collect_overdue_invoices': ['Collect the overdue invoices', 'Finance is asked to collect what the customer owes past due.'],
  'credit_limit_review': ['Review the credit limit', 'The Finance Director is asked to review the customer\u2019s credit limit.'],
  'choose_one_of': ['Choose one of two products', 'A rule allows only one of two products on the deal.'],
  'not_eligible_at_destination': ['Not available at the destination', 'The product cannot be sold or installed at the destination.'],

  /* approver roles and rule sets */
  'Regional_Manager': ['Regional Sales Manager', 'The approver for routine sales approvals.'],
  'Sales_Director': ['Sales Director', 'A sales approver above the regional manager.'],
  'Sales_VP': ['VP Sales', 'The highest sales approver.'],
  'Finance_Director': ['Finance Director', 'The approver for credit and payment exceptions.'],
  'Legal_Compliance': ['Legal Counsel', 'The approver for contract changes.'],
  'BASELINE_2026': ['Germany rules', 'The rule set used for customers in Germany.'],
  'STRICT_EXPERIMENT': ['Egypt rules', 'The rule set used for customers in Egypt.']
};

const REGION = {DE: 'Germany', EG: 'Egypt'};
const RULE_ID = /^(PR|PO|AP|CFG)-([A-Z]{2})-(.+)$/;
const RULE_FIND = 'rules?\\b';

/* The table entry of a code, or null. A rule id (PR-DE-DISCOUNT-CAP) is looked up by its name part. */
export function lookup(code) {
  const c = String(code ?? '');
  if (Object.prototype.hasOwnProperty.call(LABELS, c)) return {phrase: LABELS[c][0], meaning: LABELS[c][1]};
  const m = RULE_ID.exec(c);
  if (m) {
    const key = m[3].startsWith('FLOOR-') ? 'rule:FLOOR' : m[1] === 'CFG' ? 'rule:CFG' : 'rule:' + m[3];
    if (Object.prototype.hasOwnProperty.call(LABELS, key)) {
      const e = LABELS[key];
      return {phrase: e[0] + (REGION[m[2]] ? ' (' + REGION[m[2]] + ')' : ''), meaning: e[1]};
    }
  }
  if (/^CFG-/.test(c)) return {phrase: LABELS['rule:CFG'][0], meaning: LABELS['rule:CFG'][1]};
  return null;
}

/* The plain phrase of a code; an unknown code comes back unchanged. */
export const phraseOf = code => { const e = lookup(code); return e ? e.phrase : String(code ?? ''); };

const fold = inner => `<details class="fold"><summary>details</summary><span class="foldbody">${inner}</span></details>`;

/* A code as HTML: the plain phrase, then a collapsed fold with the meaning and the original code. Unknown: the code itself. */
export function codeHTML(code) {
  const e = lookup(code);
  if (!e) return `<code>${esc(code)}</code>`;
  return `<span class="plain">${esc(e.phrase)}</span> ${fold(`${esc(e.meaning)} <code>${esc(code)}</code>`)}`;
}

/* ---- product names next to product ids ---------------------------------------------------------------------- */
let products = {};
let loading = null;
export const setProductNames = map => { products = map || {}; };
export const productName = id => products[id] || '';

export function ensureProductNames() {
  if (!loading) loading = api('/demo/product-names').then(r => { products = r.products || {}; }).catch(() => { loading = null; });
  return loading;
}

const PRODUCT_ID = /\b(?:SELL|COMP)-[A-Z0-9_]+-\d{3}\b/g;
export const withNames = escaped => escaped.replace(PRODUCT_ID, id => (products[id] ? `${esc(products[id])} (${id})` : id));

/* ---- sentences ------------------------------------------------------------------------------------------------- */
const CHECK_TITLE = {configuration: 'Configuration', fulfillment: 'Fulfillment', pricing: 'Pricing', credit: 'Credit and payment terms'};
const tokenKeys = Object.keys(LABELS).filter(k => /_/.test(k)).sort((a, b) => b.length - a.length);
const TOKEN = new RegExp(`\\b(?:(?:PR|PO|AP|CFG)-[A-Z]{2}-[A-Z0-9-]*[A-Z0-9]|${tokenKeys.join('|')})\\b`, 'g');
const ID_PAREN = new RegExp(`\\s*\\((?:finding|${RULE_FIND}|product|entry|intake code|run_failed|line D-)(?: ?[^)]*)?\\)`, 'g');

/* Escaped HTML for a sentence the backend wrote: technical wording in plain words, product names beside product ids.
   If anything was reworded, the original sentence stays available in a collapsed "details" fold. Text is escaped first,
   so nothing in it can run as HTML. */
export function sentenceHTML(text) {
  const original = String(text ?? '');
  let s = original;
  s = s.replace(/\s*Technical detail:.*$/s, '');
  s = s.replace(/\s*\((?:candidate in section )?candidate\.suggested\)/g, '');
  s = s.replace(/candidate\.best_attempt/g, 'the best attempt');
  s = s.replace(ID_PAREN, '');
  s = s.replace(/\bstopped at (configuration|fulfillment|pricing|credit)\b/g, (_m, c) => `stopped at the ${CHECK_TITLE[c]} check`);
  let reworded = s !== original;
  const html = withNames(esc(s).replace(TOKEN, t => {
    const e = lookup(t);
    if (!e) return t;
    reworded = true;
    return esc(e.phrase);
  }));
  return reworded ? html + ' ' + fold(`<code>${esc(original)}</code>`) : html;
}
