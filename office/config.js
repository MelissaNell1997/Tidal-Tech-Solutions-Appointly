// ============ Office Buddy – client settings ============
// Fill these in for each new client (see SETUP.md).
window.APP_CONFIG = {
  // Supabase project (Supabase > Project Settings > API, or ask Claude)
  url: "https://gitptdhmojjoiednwglw.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdpdHB0ZGhtb2pqb2llZG53Z2x3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzczNzQ1OTYsImV4cCI6MjA5Mjk1MDU5Nn0.PO-ODy7AkmtgWZYRi9NDJqcqoIuOJa6cjHPawUIuhSc",

  // Shown on the sign-in screen, in the browser tab and as the app name before signing in
  businessName: "Tidal Tech Solutions",
  nameLine1: "Tidal Tech Solutions",      // big line on the sign-in screen
  nameLine2: "Office Buddy · quotes & invoices",   // small line under it (can be "")

  // ---------- Colours ----------
  // Use hex colours (#rrggbb). Leave a line out to keep the standard Office Buddy colour.
  palette: {
    dark:        "#0b0b0b",
    primary:     "#d9480f",
    accent:      "#ff8a1f",
    accentLight: "#ffc233",
    tint:        "#fff3e6",
    background:  "#f6f4f1",
    ink:         "#141414",
    muted:       "#6b6660",
    line:        "#e8e2da",
    onDark:      "#ffffff",
    onDarkMuted: "#a3a3a3",
    buttonText:  "#1a0b00",
    button: "linear-gradient(135deg,#ff3b1f,#ff8a1f 55%,#ffc233)"
  },

  // ---------- Fonts (any Google Font name) ----------
  fonts: {
    heading: "Plus Jakarta Sans",
    body: "Plus Jakarta Sans",
    headingSerif: false,     // true if the heading font is a serif font
    documentTitle: "sans"    // "serif" or "sans" for INVOICE / QUOTATION on PDFs
  }
};
