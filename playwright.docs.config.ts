import config from './playwright.config'
export default { ...config, testIgnore: [], testMatch: '**/docs.spec.ts' }
