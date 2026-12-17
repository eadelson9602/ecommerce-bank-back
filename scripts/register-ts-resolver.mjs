import { register } from 'node:module';

register('./resolve-js-as-ts.mjs', {
  parentURL: import.meta.url,
});
