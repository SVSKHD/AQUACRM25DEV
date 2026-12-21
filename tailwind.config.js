/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  // `dark:` follows the OS setting (as before) and also applies inside dark
  // drawers (ResizableFloatingSidebar): classic drawers are always dark, new-UI
  // drawers (.nui-layer) only in app dark mode, when they get the dark class.
  darkMode: [
    "variant",
    [
      // Classic shell: the OS setting. New UI (/app): the app theme
      // (html.dark), so classic panels inside it match the shell.
      "@media (prefers-color-scheme: dark) { &:is(:not(:is(.nui, .nui-layer) *)) }",
      "&:is(html.dark .nui *)",
      // Centred dialogs the new UI renders outside .nui (portals).
      "&:is(html.dark .nui-modal *)",
      "&:is(.aquacrm-dialog-shell.dark *)",
    ],
  ],
  theme: {
    extend: {
      // Pass 2 theme tokens (light values in :root, dark values under .dark in
      // src/styles/liquidControls.css), so components can write `text-aqua-tx3`.
      colors: {
        aqua: Object.fromEntries(
          [
            "tx",
            "tx2",
            "tx3",
            "tx4",
            "acc",
            "acctx",
            "accsoft",
            "accsoft2",
            "card",
            "cardbd",
            "sunk",
            "line",
            "line2",
            "hov",
            "sel",
            "ctl",
            "ctlbd",
            "ctlhov",
            "goodfg",
            "goodbg",
            "warnfg",
            "warnbg",
            "badfg",
            "badbg",
            "neufg",
            "neubg",
            "infofg",
            "infobg",
            "tipbg",
            "tiptx",
            "dangerbg",
            "dangerbd",
            "dangertx",
          ].map((name) => [name, `var(--aqua-${name})`]),
        ),
      },
      boxShadow: { "aqua-card": "var(--aqua-cardsh)" },
      backgroundImage: { "aqua-grad": "var(--aqua-grad)" },
    },
  },
  plugins: [],
};
