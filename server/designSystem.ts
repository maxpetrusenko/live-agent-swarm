export const SWARM_DESIGN_SYSTEM_CSS = `
:root {
  --sw-paper: #F8F9FA;
  --sw-surface: #FFFFFF;
  --sw-subtle: #F1F3F6;
  --sw-ink: #121417;
  --sw-ink-soft: #2B303A;
  --sw-muted: #5C6573;
  --sw-faint: #8C95A4;
  --sw-line: #E4E7EC;
  --sw-line-strong: #CFD6E0;
  --sw-accent: #0D99FF;
  --sw-teal: #0F766E;
  --sw-ember: #E85D04;
  --sw-pass: #059669;
  --sw-fail: #E5484D;
}

.sw-site-root {
  width: 1200px;
  max-width: 100%;
  margin: 0 auto;
  background: var(--sw-paper);
  color: var(--sw-ink);
  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.sw-site-root *,
.sw-site-root *::before,
.sw-site-root *::after {
  box-sizing: border-box;
}

.sw-site-root h1,
.sw-site-root h2,
.sw-site-root h3,
.sw-site-root h4 {
  font-family: "Space Grotesk", sans-serif;
  color: var(--sw-ink);
  margin: 0;
}

.sw-site-root p {
  margin: 0;
}

.sw-site-root a {
  color: inherit;
  text-decoration: none;
}

.sw-band {
  position: relative;
  width: 100%;
  padding: 72px 72px;
  background: var(--sw-paper);
  border-bottom: 1px solid var(--sw-line);
}

.sw-band.sw-surface {
  background: var(--sw-surface);
}

.sw-band.sw-compact {
  padding: 0 72px;
}

/* Structural hairline grid matching swarm-site architectural rhythm */
.sw-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: "JetBrains Mono", monospace;
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--sw-accent);
  margin-bottom: 18px;
}

.sw-eyebrow::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.sw-h1 {
  font-size: 58px;
  font-weight: 700;
  line-height: 1.04;
  letter-spacing: -0.038em;
  color: var(--sw-ink);
}

.sw-h2 {
  font-size: 38px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.032em;
  color: var(--sw-ink);
}

.sw-h3 {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--sw-ink);
}

.sw-lead {
  font-size: 17px;
  line-height: 1.6;
  color: var(--sw-muted);
  max-width: 520px;
}

.sw-body {
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--sw-muted);
}

.sw-mono {
  font-family: "JetBrains Mono", monospace;
  font-variant-numeric: tabular-nums;
}

/* Buttons */
.sw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 20px;
  border-radius: 8px;
  border: 1px solid var(--sw-line-strong);
  background: var(--sw-surface);
  color: var(--sw-ink);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.08s ease;
}

.sw-btn:hover {
  background: var(--sw-subtle);
  border-color: #b7c0ce;
}

.sw-btn:active {
  transform: translateY(1px);
}

.sw-btn-dark {
  background: var(--sw-ink);
  border-color: var(--sw-ink);
  color: #ffffff;
}

.sw-btn-dark:hover {
  background: #252a33;
  border-color: #252a33;
}

.sw-btn-sm {
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
}

/* Navigation */
.sw-nav {
  height: 74px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.sw-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: "Space Grotesk", sans-serif;
  font-weight: 700;
  font-size: 18px;
  letter-spacing: -0.025em;
}

.sw-brand-mark {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: var(--sw-ink);
  display: inline-grid;
  place-items: center;
  color: #ffffff;
}

.sw-nav-links {
  display: flex;
  align-items: center;
  gap: 26px;
  font-size: 14px;
  font-weight: 500;
  color: var(--sw-muted);
}

.sw-nav-links a:hover {
  color: var(--sw-ink);
}

.sw-nav-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sw-input {
  height: 36px;
  padding: 0 12px;
  border-radius: 7px;
  border: 1px solid var(--sw-line-strong);
  background: var(--sw-paper);
  color: var(--sw-ink);
  font-size: 13px;
  outline: none;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.sw-input:focus {
  border-color: var(--sw-accent);
  background: var(--sw-surface);
}

.sw-status-pill {
  font-family: "JetBrains Mono", monospace;
  font-size: 11.5px;
  color: var(--sw-muted);
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--sw-subtle);
  border: 1px solid var(--sw-line);
  white-space: nowrap;
}

/* Hero Grid */
.sw-hero-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 56px;
  align-items: center;
}

.sw-hero-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 28px;
}

.sw-card {
  background: var(--sw-surface);
  border: 1px solid var(--sw-line);
  border-radius: 14px;
  padding: 28px;
  box-shadow: 0 1px 3px rgba(18, 20, 23, 0.04);
}

.sw-estimator-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--sw-line);
  margin-bottom: 20px;
}

.sw-estimator-value {
  font-family: "Space Grotesk", sans-serif;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--sw-ink);
  margin: 12px 0 18px;
}

.sw-range {
  width: 100%;
  accent-color: var(--sw-accent);
  cursor: pointer;
}

.sw-estimator-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--sw-line);
}

.sw-mini-label {
  font-family: "JetBrains Mono", monospace;
  font-size: 10.5px;
  text-transform: uppercase;
  color: var(--sw-faint);
}

.sw-mini-val {
  font-family: "Space Grotesk", sans-serif;
  font-size: 17px;
  font-weight: 700;
  color: var(--sw-ink);
  margin-top: 3px;
}

/* Architectural Stats Band (full-width hairlines like swarm-site) */
.sw-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 36px;
}

.sw-segmented {
  display: inline-flex;
  padding: 3px;
  border-radius: 8px;
  background: var(--sw-subtle);
  border: 1px solid var(--sw-line);
}

.sw-seg-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--sw-muted);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.sw-seg-btn.active {
  background: var(--sw-surface);
  color: var(--sw-ink);
  box-shadow: 0 1px 2px rgba(18, 20, 23, 0.08);
}

.sw-stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border: 1px solid var(--sw-line);
  border-radius: 14px;
  background: var(--sw-paper);
  overflow: hidden;
}

.sw-stat-cell {
  padding: 28px 26px;
  border-right: 1px solid var(--sw-line);
}

.sw-stat-cell:last-child {
  border-right: none;
}

.sw-stat-num {
  font-family: "Space Grotesk", sans-serif;
  font-size: 42px;
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.05;
  color: var(--sw-ink);
  margin-bottom: 10px;
}

.sw-stat-desc {
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--sw-muted);
}

/* Spec Playground Band */
.sw-split-grid {
  display: grid;
  grid-template-columns: 0.9fr 1.1fr;
  gap: 48px;
  align-items: start;
}

.sw-code-win {
  background: var(--sw-surface);
  border: 1px solid var(--sw-line-strong);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(18, 20, 23, 0.04);
}

.sw-code-bar {
  height: 40px;
  padding: 0 16px;
  background: var(--sw-subtle);
  border-bottom: 1px solid var(--sw-line);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sw-code-dots {
  display: flex;
  gap: 7px;
}

.sw-code-dots span {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #d0d7e2;
}

.sw-code-area {
  width: 100%;
  min-height: 224px;
  padding: 18px 20px;
  border: none;
  background: #fcfcfd;
  color: var(--sw-ink);
  font-family: "JetBrains Mono", monospace;
  font-size: 13px;
  line-height: 1.65;
  resize: vertical;
  outline: none;
  display: block;
}

.sw-code-foot {
  padding: 12px 16px;
  border-top: 1px solid var(--sw-line);
  background: var(--sw-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* Pricing Grid */
.sw-pricing-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}

.sw-plan-card {
  background: var(--sw-surface);
  border: 1px solid var(--sw-line);
  border-radius: 14px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sw-plan-card.featured {
  border-color: var(--sw-ink);
  box-shadow: 0 8px 24px rgba(18, 20, 23, 0.06);
}

.sw-plan-price {
  font-family: "Space Grotesk", sans-serif;
  font-size: 44px;
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1;
}

.sw-plan-list {
  list-style: none;
  margin: 0;
  padding: 16px 0 0;
  border-top: 1px solid var(--sw-line);
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13.5px;
  color: var(--sw-ink-soft);
  flex: 1;
}

/* FAQ & Footer */
.sw-faq-list {
  border-top: 1px solid var(--sw-line);
}

.sw-faq-item {
  border-bottom: 1px solid var(--sw-line);
}

.sw-faq-trigger {
  width: 100%;
  padding: 20px 0;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  text-align: left;
  font-family: "Space Grotesk", sans-serif;
  font-size: 17px;
  font-weight: 600;
  color: var(--sw-ink);
  cursor: pointer;
}

.sw-faq-panel {
  padding: 0 0 20px;
  font-size: 14.5px;
  line-height: 1.65;
  color: var(--sw-muted);
  max-width: 780px;
}

.sw-footer-bar {
  margin-top: 52px;
  padding-top: 32px;
  border-top: 1px solid var(--sw-line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.sw-footer-form {
  display: flex;
  align-items: center;
  gap: 10px;
}
`;
