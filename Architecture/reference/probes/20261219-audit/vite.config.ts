import { defineConfig, type Plugin } from 'vite';
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";
const contentSecurityPolicy: Plugin = { name: 'content-security-policy', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }] };
export default defineConfig({ base: './', build: { assetsInlineLimit: 0, rolldownOptions: { input: ['index.html', 'noicon.html', 'stack.html', 'capture.html', 'rail.html'] } }, plugins: [contentSecurityPolicy] });
