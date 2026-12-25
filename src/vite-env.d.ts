/// <reference types="vite/client" />

// Build stamp from vite.config.ts (`define`); read through config/version.ts.
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
declare const __APP_BRANCH__: string;
declare const __APP_DIRTY__: boolean;
declare const __APP_BUILT_AT__: string;
