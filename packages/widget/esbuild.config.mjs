import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';

const isWatch = process.argv.includes('--watch');

const INTERNAL_CSS_VARS = [
  '--fb-primary-border',
  '--fb-primary-hover',
  '--fb-bg-secondary',
  '--fb-error-border',
  '--fb-accent-text',
  '--fb-modal-width',
  '--fb-primary-rgb',
  '--fb-primary-fg',
  '--fb-text-muted',
  '--fb-error-text',
  '--fb-radius-sm',
  '--fb-error-bg',
  '--fb-primary',
  '--fb-soft-bg',
  '--fb-success',
  '--fb-warning',
  '--fb-border',
  '--fb-radius',
  '--fb-error',
  '--fb-font',
  '--fb-text',
  '--fb-pink',
  '--fb-dev',
  '--fb-bg',
  '--fb-t',
].map((full, index) => [full, `--${index.toString(36)}`]);

const INTERNAL_CLASSES = [
  'fb-choose-screenshot-btn',
  'fb-screenshot-success',
  'fb-screenshot-error',
  'fb-screenshot-muted',
  'fb-screenshot-badge',
  'fb-screenshot-input',
  'fb-update-theme-dark',
  'fb-screenshot-row',
  'fb-update-eyebrow',
  'fb-update-summary',
  'fb-update-overlay',
  'fb-update-actions',
  'fb-update-powered',
  'fb-widget-styles',
  'fb-update-modal',
  'fb-update-close',
  'fb-update-image',
  'fb-update-title',
  'fb-update-list',
  'fb-success-icon',
  'fb-capture-btn',
  'fb-header-text',
  'fb-star-filled',
  'fb-char-danger',
  'fb-update-cta',
  'fb-categories',
  'fb-char-count',
  'fb-star-empty',
  'fb-star-hover',
  'fb-star-label',
  'fb-file-input',
  'fb-btn-cancel',
  'fb-btn-submit',
  'fb-retry-btn',
  'fb-char-warn',
  'fb-subtitle',
  'fb-textarea',
  'fb-visible',
  'fb-cat-icon',
  'fb-cat-btn',
  'fb-similar',
  'fb-sim-row',
  'fb-sim-txt',
  'fb-sim-btn',
  'fb-spinner',
  'fb-success',
  'fb-captcha',
  'fb-powered',
  'fb-overlay',
  'fb-header',
  'fb-cf-chk',
  'fb-sim-hd',
  'fb-active',
  'fb-btn-sm',
  'fb-actions',
  'fb-title',
  'fb-field',
  'fb-label',
  'fb-input',
  'fb-stars',
  'fb-error',
  'fb-close',
  'fb-modal',
  'fb-body',
  'fb-form',
  'fb-star',
  'fb-help',
  'fb-spin',
  'fb-art',
  'fb-b-p',
  'fb-b-d',
  'fb-odl',
  'fb-opb',
  'fb-opt',
  'fb-opr',
  'fb-opl',
  'fb-od',
  'fb-pd',
  'fb-op',
  'fb-pp',
  'fb-cf',
  'fb-hp',
  'fb-open',
  'fb-r',
].map((full, index) => [full, `f${index.toString(36)}`]);

const INTERNAL_IDS = [
  'fb-captcha-token-',
  'fb-field-error-',
  'fb-screenshot-',
  'fb-captcha-',
  'fb-email-',
  'fb-file-',
  'fb-msg-',
  'fb-pos-',
  'fb-cf-',
  'fb-ut-',
  'fb-us-',
].map((full, index) => [full, `fi${index}-`]);

function shortenTokens(source) {
  if (isWatch) return source;
  let out = source;
  for (const [full, short] of INTERNAL_CSS_VARS) {
    out = out.replace(new RegExp(`${full}(?![a-z0-9-])`, 'g'), short);
  }
  for (const [full, short] of INTERNAL_CLASSES) {
    out = out.replace(new RegExp(`(?<![a-z0-9-])${full}(?![a-z0-9-])`, 'g'), short);
  }
  for (const [full, short] of INTERNAL_IDS) {
    out = out.replaceAll(full, short);
  }
  return out;
}

const cssPlugin = {
  name: 'inline-css',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, (args) => {
      const css = shortenTokens(readFileSync(args.path, 'utf8'));
      const minified = esbuild.transformSync(css, { loader: 'css', minify: true }).code.trim();
      return {
        contents: `export default ${JSON.stringify(minified)};`,
        loader: 'js',
      };
    });
  },
};

/** @type {esbuild.BuildOptions} */
const widgetConfig = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  minify: !isWatch,
  legalComments: 'none',
  drop: isWatch ? [] : ['debugger'],
  sourcemap: isWatch,
  target: 'es2022',
  format: 'iife',
  outfile: 'dist/widget.js',
  mangleProps: /^(_fb_|initializeModules$|hasActiveFeedbackDraft$|handleConfigUpdate$|applyFeedbackConfiguration$|setupFeedbackPresentation$|loadBootstrap$|selectedCategory$|triggerSelector$|handleDelegatedTriggerClick$|screenshotDiagnostic$|screenshotData$|manualPresentation$|feedbackEnabled$|dataUrlToBlob$|markSeen$|markDismissed$|cfg$)/,
  plugins: [cssPlugin],
  define: {
    'process.env.NODE_ENV': isWatch ? '"development"' : '"production"',
  },
};

/** @type {esbuild.BuildOptions} */
const captureConfig = {
  entryPoints: ['src/capture-renderer.ts'],
  bundle: true,
  minify: !isWatch,
  legalComments: 'none',
  drop: isWatch ? [] : ['debugger'],
  sourcemap: isWatch,
  target: 'es2020',
  format: 'esm',
  outfile: 'dist/capture.mjs',
  define: {
    'process.env.NODE_ENV': isWatch ? '"development"' : '"production"',
  },
};

if (isWatch) {
  const [widgetContext, captureContext] = await Promise.all([
    esbuild.context(widgetConfig),
    esbuild.context(captureConfig),
  ]);
  await Promise.all([widgetContext.watch(), captureContext.watch()]);
  console.log('[widget] watching for changes...');
} else {
  const [widgetResult, captureResult] = await Promise.all([
    esbuild.build({ ...widgetConfig, metafile: true }),
    esbuild.build({ ...captureConfig, metafile: true }),
  ]);
  writeFileSync('dist/widget.js', shortenTokens(readFileSync('dist/widget.js', 'utf8')));
  const text = await esbuild.analyzeMetafile(widgetResult.metafile);
  const captureText = await esbuild.analyzeMetafile(captureResult.metafile);
  console.log(text);
  console.log(captureText);
  console.log('[widget] build complete');
}
