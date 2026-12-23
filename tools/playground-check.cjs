/* Run real WordPress tests using the locally installed Playground CLI 3.1.60. */
const fs = require('fs');
const path = require('path');
const base = require('./lib/env.cjs').modules();
// Offline boot from the already downloaded archive; no live version API is needed.
const nativeFetch = global.fetch;
global.fetch = async (input, options) => {
  const url = String(input.url || input);
  if (url.includes('api.wordpress.org/core/version-check')) {
    return Response.json({ offers: [{ response: 'autoupdate', version: '7.1.3', download: 'https://wordpress.org/wordpress-7.1.3.zip' }] });
  }
  return nativeFetch(input, options);
};
const { runCLI } = require(path.join(base, '@wp-playground/cli'));
(async () => {
  const repo = path.resolve(__dirname, '..');
  const code = fs.readFileSync(path.join(__dirname, 'tests/theme-integration.php'), 'utf8');
  const workers = Number(process.env.BST_TEST_WORKERS || 1);
  if (!Number.isInteger(workers) || workers < 1 || workers > 6) { throw new Error('BST_TEST_WORKERS must be an integer from 1 to 6.'); }
  const mount = [{ hostPath: path.join(repo, 'bigspy-ai-theme-wp'), vfsPath: '/wordpress/wp-content/themes/bigspy-ai-theme-wp' }];
  const steps = [{ step: 'activateTheme', themeFolderName: 'bigspy-ai-theme-wp' }, { step: 'runPHP', code }];
  if (process.argv.includes('--welcome')) steps.push({ step: 'runPHP', code: fs.readFileSync(path.join(__dirname, 'tests/welcome-integration.php'), 'utf8') });
  if (process.argv.includes('--suite')) {
    mount.push({ hostPath: path.resolve(repo, '../env/woocommerce'), vfsPath: '/wordpress/wp-content/plugins/woocommerce' },
      { hostPath: path.resolve(repo, '../plugin-suite'), vfsPath: '/wordpress/wp-content/plugins/bigspy-ai-list-suite' });
    steps.push({ step: 'activatePlugin', pluginPath: 'woocommerce/woocommerce.php' },
      { step: 'runPHP', code: "<?php require '/wordpress/wp-load.php'; update_option('bst_features', ['listing','abilities']);" },
      { step: 'runPHP', code: "<?php require '/wordpress/wp-load.php'; if (!function_exists('bst_render_listing_elements') || bst_render_listing_elements(['elementType'=>'popular']) !== '') throw new Exception('Missing Suite fallback');" },
      { step: 'activatePlugin', pluginPath: 'bigspy-ai-list-suite/bigspy-ai-list-suite.php' },
      { step: 'runPHP', code: fs.readFileSync(path.join(__dirname, 'tests/suite-integration.php'), 'utf8') });
  }
  const server = await runCLI({ command: 'server', port: 9417, php: '8.3', wp: process.env.BST_TEST_WP || '7.1.3', workers,
    mount, blueprint: { steps },
    login: true, skipBrowser: true, verbosity: 'normal' });
  try {
    const response = await nativeFetch(new URL('/wp-content/uploads/bst-verification.json', server.serverUrl));
    if (!response.ok) { throw new Error('Theme verification results missing: HTTP ' + response.status); }
    const result = await response.json();
    if (!Array.isArray(result.checks) || !result.checks.length || result.checks.some(check => check.pass !== true)) {
      throw new Error('Theme integration checks failed: ' + JSON.stringify(result));
    }
    console.log('THEME_CHECKS', result.checks.length, 'passed');
    for (const check of result.checks) { console.log('PASS', check.test); }
    if (process.argv.includes('--editor')) {
      const run = require('util').promisify(require('child_process').execFile);
      const test = await run(process.execPath, [path.join(__dirname, 'tests/admin-browser-check.cjs')], { timeout: 120000, windowsHide: true });
      console.log(test.stdout);
    }
    console.log('PLAYGROUND_READY', server.serverUrl);
  } finally {
    if (!process.argv.includes('--serve')) { await server[Symbol.asyncDispose](); }
  }
})().catch(e => { console.error(e.messages?.slice(-10) || e.message); process.exit(1); });
