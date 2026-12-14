import type { Config } from "tailwindcss"

// Design tokens. Semantic scales alias Tailwind's palette through its CSS variables, so a
// rename here recolours the whole storefront. See .agents/skills/project-conventions/design-system.md.
const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

function paletteAlias(palette: string): Record<string, string> {
    return Object.fromEntries(SCALE_STEPS.map((step) => [step, `var(--color-${palette}-${step})`]))
}

export default <Partial<Config>>{
    content: ["./app/components/**/*.{vue,js,ts}", "./app/layouts/**/*.vue", "./app/pages/**/*.vue", "./app/app.vue"],
    theme: {
        extend: {
            colors: {
                // Primary actions: the near-black slate of the header, footer and primary buttons.
                brand: {
                    DEFAULT: "var(--color-slate-950)",
                    hover: "var(--color-slate-800)",
                    soft: "var(--color-slate-100)"
                },
                // Gold accents: tints, links, badges, markers. `cta` is the muted gold of accent buttons.
                accent: {
                    ...paletteAlias("amber"),
                    cta: "#cda45e",
                    "cta-hover": "#d8b57a"
                },
                danger: paletteAlias("rose"),
                success: paletteAlias("emerald"),
                warning: paletteAlias("amber"),
                focus: {
                    DEFAULT: "var(--color-amber-300)",
                    inverse: "var(--color-white)"
                },
                surface: {
                    soft: "var(--color-slate-50)",
                    raised: "var(--color-white)"
                },
                // Text on light surfaces, from strongest to weakest.
                ink: {
                    primary: "var(--color-slate-950)",
                    secondary: "var(--color-slate-700)",
                    muted: "var(--color-slate-600)",
                    subtle: "var(--color-slate-500)"
                }
            },
            fontFamily: {
                sans: ["Archivo", "sans-serif"]
            },
            fontSize: {
                "label-xs": ["0.72rem", { lineHeight: "1rem" }],
                "label-sm": ["0.78rem", { lineHeight: "1.1rem" }]
            },
            letterSpacing: {
                label: "0.14em",
                "label-tight": "0.12em"
            },
            boxShadow: {
                card: "0 10px 26px rgba(2, 6, 23, 0.05)",
                panel: "0 18px 48px rgba(2, 6, 23, 0.08)",
                elevated: "0 22px 54px rgba(2, 6, 23, 0.14)",
                sticky: "0 -4px 16px rgba(2, 6, 23, 0.08)"
            },
            maxWidth: {
                measure: "68ch"
            },
            gridTemplateColumns: {
                checkout: "minmax(0, 1fr) 24rem"
            },
            maxHeight: {
                "screen-sticky-header": "calc(100vh - 6rem)"
            }
        }
    }
}
