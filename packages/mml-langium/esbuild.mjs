//@ts-check
import * as esbuild from 'esbuild';
import {copyFile, mkdir} from 'node:fs/promises';

const watch = process.argv.includes('--watch');
const minify = process.argv.includes('--minify');

const success = watch ? 'Watch build succeeded' : 'Build succeeded';

async function copyCodiconAssets() {
    const codiconsDir = new URL('../../out/extension/webview/codicons/', import.meta.url);
    await mkdir(codiconsDir, {recursive: true});
    await copyFile(
        new URL('../../node_modules/@vscode/codicons/dist/codicon.css', import.meta.url),
        new URL('codicon.css', codiconsDir)
    );
    await copyFile(
        new URL('../../node_modules/@vscode/codicons/dist/codicon.ttf', import.meta.url),
        new URL('codicon.ttf', codiconsDir)
    );
}

function getTime() {
    const date = new Date();
    return `[${`${padZeroes(date.getHours())}:${padZeroes(date.getMinutes())}:${padZeroes(date.getSeconds())}`}] `;
}

function padZeroes(i) {
    return i.toString().padStart(2, '0');
}

const plugins = [{
    name: 'watch-plugin',
    setup(build) {
        build.onEnd(result => {
            if (result.errors.length === 0) {
                console.log(getTime() + success);
            }
        });
    },
}];

const ctx = await esbuild.context({
    // Entry points for the vscode extension and the language server
    entryPoints: ['src/extension/main.ts', 'src/language/main.ts'],
    outdir: '../../out',
    bundle: true,
    target: "ES2017",
    // VSCode's extension host is still using cjs, so we need to transform the code
    format: 'cjs',
    // To prevent confusing node, we explicitly use the `.cjs` extension
    outExtension: {
        '.js': '.cjs'
    },
    loader: { '.ts': 'ts' },
    external: ['vscode'],
    platform: 'node',
    sourcemap: !minify,
    minify,
    plugins
});

const webViewCtx = await esbuild.context({
    entryPoints: ['./src/extension/webview/index.tsx'],
    outfile: '../../out/extension/webview/index.wv.js',
    platform: 'browser',
    bundle: true,
    format: 'cjs',
    target: 'ES2017',
    minify: minify,
    sourcemap: !minify,
    plugins: plugins,
    loader: {
        '.ts': 'ts',
        '.tsx': 'tsx',
        '.css': 'css',
    },
    resolveExtensions: ['.ts', '.js', '.tsx']
});

const cliCtx = await esbuild.context({
    entryPoints: ['src/cli/main.ts'],
    outfile: '../../out/cli/main.js',
    bundle: true,
    target: 'node24',
    format: 'esm',
    platform: 'node',
    sourcemap: !minify,
    minify,
    plugins
});

if (watch) {
    await copyCodiconAssets();
    await ctx.watch();
    await webViewCtx.watch();
    await cliCtx.watch();
} else {
    await ctx.rebuild();
    await webViewCtx.rebuild();
    await cliCtx.rebuild();
    await copyCodiconAssets();
    ctx.dispose();
    webViewCtx.dispose();
    cliCtx.dispose();
}
