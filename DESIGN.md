---
name: CBT Turiday Minimalist Navy
description: Minimalist, high-contrast educational assessment system in Deep Navy, Royal Blue, and Crisp White.
colors:
  primary: "#0A192F"       # Deep Navy — primary headings, dark showcase, sidebar
  secondary: "#475569"     # Slate — secondary text, captions, table headers
  tertiary: "#1D4ED8"      # Royal Blue — primary CTA, active tab, focus ring
  tertiary-hover: "#1E40AF"
  tertiary-soft: "#EFF6FF" # Royal Ice — subtle active tint & row hover
  neutral: "#F8FAFC"       # Page canvas background
  surface: "#FFFFFF"       # Card, form, and table surface
  border: "#E2E8F0"        # 1px hairline border
  on-primary: "#FFFFFF"    # Text on primary/tertiary surfaces
  success: "#059669"
  warning: "#D97706"
  danger: "#DC2626"
typography:
  display:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "2rem"
    fontWeight: 800
    letterSpacing: "-0.03em"
  h1:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter"
    fontSize: "0.9375rem"
    lineHeight: 1.6
  label:
    fontFamily: "JetBrains Mono"
    fontSize: "0.75rem"
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# CBT Turiday Design System (`DESIGN.md`)

Single source of truth for **CBT Turiday** UI across `login.html`, `portal.html`, `student.html`, `teacher.html`, `admin.html`, and `invigilator.html`.

## Core Principles
1. **Minimalist Clarity:** Crisp white (`#FFFFFF`) surfaces on a calm off-white canvas (`#F8FAFC`), framed by `1px solid #E2E8F0` hairline borders.
2. **Navy & Royal Blue Hierarchy:** Deep Navy (`#0A192F`) anchors authority (headers, sidebars, showcase panels), while Royal Blue (`#1D4ED8`) highlights interactive actions, active tabs, and focus rings.
3. **Data First (Structured Tables):** Tabular operational data (schedules, monitoring, room stats, violations, essay grading, notifications) uses clean responsive `<table>` layouts with sticky headers, `tabular-nums`, and mobile horizontal scrolling.
4. **Purposeful Motion:** GSAP + ScrollTrigger entrance & reveal animations with `prefers-reduced-motion` support and zero distraction during active exams.
