import { defineConfig } from 'vite';

// These two headers make the page "cross-origin isolated". Only then does Chrome allow performance.now() with a precision of about 5 microseconds instead of 100.
const crossOriginIsolation = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
    server: { headers: crossOriginIsolation },
    preview: { headers: crossOriginIsolation },
});