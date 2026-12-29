/** Lets the identity provider's form take the page's own type, colors and square corners. */
export const authFormAppearance = {
  variables: {
    colorPrimary: "var(--auth-action)",
    colorPrimaryForeground: "var(--auth-action-ink)",
    colorBackground: "var(--auth-ground)",
    colorForeground: "var(--auth-ink)",
    colorMutedForeground: "var(--auth-ink-2)",
    colorInput: "var(--auth-ground)",
    colorInputForeground: "var(--auth-ink)",
    colorBorder: "var(--auth-field)",
    colorDanger: "var(--auth-urgent)",
    colorNeutral: "var(--auth-ink)",
    borderRadius: "2px",
    fontFamily: "var(--font-geist-sans)",
    fontSize: "1rem",
  },
  elements: {
    rootBox: "auth-form",
    cardBox: "auth-form__box",
    card: "auth-form__card",
    header: "auth-form__header",
    footer: "auth-form__footer",
  },
} as const;
