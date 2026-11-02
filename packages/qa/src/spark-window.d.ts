/** `window.__spark` as seen from QA's in-page code (test builds only). */
import type { SparkTestApi } from '@sparkplay/sdk/headless';

declare global {
  interface Window {
    __spark: SparkTestApi;
  }
}
