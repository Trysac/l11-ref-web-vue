import type { Directive } from 'vue';

/** `v-testid="'login-form'"`: the contract's data-testid (spec/testid-contract.md). */
export const vTestid: Directive<HTMLElement, string> = {
  created(el, { value }) {
    el.setAttribute('data-testid', value);
  },
  updated(el, { value }) {
    el.setAttribute('data-testid', value);
  },
};
