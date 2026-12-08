export interface SectionBlueprint {
  sectionId: string;
  title: string;
  order: number;
  expectedHeight: number;
  requiredTestIds: string[];
  designSpec: string;
  verifySpec: {
    name: string;
    action: "click" | "type" | "assert";
    selector: string;
    inputValue?: string;
    assertSelector?: string;
    expectChange?: boolean;
    expectContains?: string;
  }[];
}

export const CORE_BLUEPRINTS: SectionBlueprint[] = [
  {
    sectionId: "nav",
    title: "Navigation Header",
    order: 0,
    expectedHeight: 74,
    requiredTestIds: ["nav-brand", "nav-search", "nav-cta", "nav-status"],
    designSpec: `Use the shared architectural classes: wrap in <div class="sw-band sw-surface sw-compact"><header class="sw-nav">.
Left: <a class="sw-brand" data-testid="nav-brand" href="#hero"> with <span class="sw-brand-mark"> (clean minimal geometric SVG) + concise brand name.
Center: <nav class="sw-nav-links"> with 5 links (#hero, #metrics, #playground, #pricing, #faq).
Right: <div class="sw-nav-right"> containing:
- <input class="sw-input" style="width:170px" data-testid="nav-search" placeholder="Jump to section...">
- <span class="sw-status-pill" data-testid="nav-status">Idle</span>
- <button class="sw-btn sw-btn-dark sw-btn-sm" data-testid="nav-cta" type="button">Launch Studio</button>
In JS: typing in nav-search updates nav-status to show matched section name; clicking nav-cta updates nav-status to "Workspace ready".`,
    verifySpec: [
      {
        name: "Brand header rendered",
        action: "assert",
        selector: '[data-testid="nav-brand"]'
      },
      {
        name: "Type into nav quick-filter",
        action: "type",
        selector: '[data-testid="nav-search"]',
        inputValue: "pricing",
        assertSelector: '[data-testid="nav-status"]',
        expectChange: true
      },
      {
        name: "Click nav primary CTA",
        action: "click",
        selector: '[data-testid="nav-cta"]',
        assertSelector: '[data-testid="nav-status"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "hero",
    title: "Hero & Live Throughput Estimator",
    order: 1,
    expectedHeight: 460,
    requiredTestIds: [
      "hero-headline",
      "hero-agents-slider",
      "hero-throughput",
      "hero-primary-cta",
      "hero-cta-feedback"
    ],
    designSpec: `Wrap in <div class="sw-band"><div class="sw-hero-grid">.
Left column:
- <div class="sw-eyebrow">LIVE PARALLEL EXECUTION</div>
- <h1 class="sw-h1" data-testid="hero-headline"> (short, punchy 2-line display headline matching the mission prompt, max 7 words)
- <p class="sw-lead" style="margin-top:20px"> (sharp 2-line architectural value prop)
- <div class="sw-hero-actions">: <button class="sw-btn sw-btn-dark" data-testid="hero-primary-cta" type="button">Start Swarm</button>, <a class="sw-btn" href="#playground">Read the spec</a>
- <div class="sw-mono" style="margin-top:14px;font-size:12px;color:#5C6573" data-testid="hero-cta-feedback">Ready to deploy</div>
Right column:
- <div class="sw-card"> interactive concurrency estimator:
  - <div class="sw-estimator-header"><span class="sw-mono" style="font-size:12px;color:#5C6573">SWARM CAPACITY</span><span class="sw-status-pill">REAL-TIME</span></div>
  - <div class="sw-estimator-value" data-testid="hero-throughput">12 agents / 144 ops/min</div>
  - <input class="sw-range" type="range" min="5" max="64" value="12" data-testid="hero-agents-slider">
  - <div class="sw-estimator-meta"> with 3 clean metric mini-cells (Median Handoff, Isolated Contexts, Lock Contention).
In JS: clicking hero-primary-cta changes hero-cta-feedback to "Swarm initialized: 12 workers live"; moving hero-agents-slider updates hero-throughput dynamically based on slider value.`,
    verifySpec: [
      {
        name: "Hero headline visible",
        action: "assert",
        selector: '[data-testid="hero-headline"]'
      },
      {
        name: "Click primary hero CTA",
        action: "click",
        selector: '[data-testid="hero-primary-cta"]',
        assertSelector: '[data-testid="hero-cta-feedback"]',
        expectChange: true
      },
      {
        name: "Adjust concurrency slider",
        action: "type",
        selector: '[data-testid="hero-agents-slider"]',
        inputValue: "32",
        assertSelector: '[data-testid="hero-throughput"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "metrics",
    title: "Live Telemetry & Capabilities Grid",
    order: 2,
    expectedHeight: 340,
    requiredTestIds: [
      "metric-mode-live",
      "metric-mode-peak",
      "metric-value-0",
      "metric-value-1",
      "metric-value-2",
      "metric-value-3"
    ],
    designSpec: `Wrap in <div class="sw-band sw-surface">.
Top header: <div class="sw-section-head"> with <div><div class="sw-eyebrow">DETERMINISTIC TELEMETRY</div><h2 class="sw-h2">Built for real concurrency.</h2></div> and <div class="sw-segmented"> containing <button class="sw-seg-btn active" data-testid="metric-mode-live" type="button">Steady Load</button> and <button class="sw-seg-btn" data-testid="metric-mode-peak" type="button">Peak Burst</button>.
Below: <div class="sw-stat-grid"> with 4 <div class="sw-stat-cell"> columns, each having <div class="sw-stat-num" data-testid="metric-value-0..3"> and <div class="sw-stat-desc">.
In JS: clicking metric-mode-peak toggles .active class and updates all 4 metric-value-0..3 numbers to peak burst values; clicking metric-mode-live restores steady values.`,
    verifySpec: [
      {
        name: "Metrics cards rendered",
        action: "assert",
        selector: '[data-testid="metric-value-0"]'
      },
      {
        name: "Switch to Peak Burst metrics",
        action: "click",
        selector: '[data-testid="metric-mode-peak"]',
        assertSelector: '[data-testid="metric-value-0"]',
        expectChange: true
      },
      {
        name: "Switch back to Steady Load",
        action: "click",
        selector: '[data-testid="metric-mode-live"]',
        assertSelector: '[data-testid="metric-value-0"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "playground",
    title: "Interactive Swarm Spec Playground",
    order: 3,
    expectedHeight: 450,
    requiredTestIds: [
      "preset-starter",
      "preset-scale",
      "config-editor",
      "validate-config-btn",
      "config-status"
    ],
    designSpec: `Wrap in <div class="sw-band"><div class="sw-split-grid">.
Left column:
- <div class="sw-eyebrow">DECLARATIVE ROUTING</div>
- <h2 class="sw-h2">One file orchestrates the whole swarm.</h2>
- <p class="sw-body" style="margin-top:16px"> (concise 2-sentence explanation of locks, routing, and Playwright checks)
- <div style="display:flex;gap:10px;margin-top:24px"> with <button class="sw-btn sw-btn-sm" data-testid="preset-starter" type="button">8-Agent Starter</button> and <button class="sw-btn sw-btn-sm" data-testid="preset-scale" type="button">24-Agent Fleet</button>.
Right column:
- <div class="sw-code-win"> with <div class="sw-code-bar"><div class="sw-code-dots"><span></span><span></span><span></span></div><span class="sw-mono" style="font-size:12px;color:#5C6573">swarm.yaml</span></div>
- <textarea class="sw-code-area" data-testid="config-editor"> prefilled with clean YAML defining agents, locks, and verification.
- <div class="sw-code-foot"><span class="sw-status-pill" data-testid="config-status">Ready to validate</span><button class="sw-btn sw-btn-dark sw-btn-sm" data-testid="validate-config-btn" type="button">Validate Spec</button></div>
In JS: preset buttons swap realistic YAML into config-editor and update config-status; validate-config-btn parses worker count and updates config-status with a deterministic validation summary.`,
    verifySpec: [
      {
        name: "Load 20-Agent Fleet preset",
        action: "click",
        selector: '[data-testid="preset-scale"]',
        assertSelector: '[data-testid="config-editor"]',
        expectChange: true
      },
      {
        name: "Validate swarm YAML spec",
        action: "click",
        selector: '[data-testid="validate-config-btn"]',
        assertSelector: '[data-testid="config-status"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "pricing",
    title: "Pricing & Billing Switcher",
    order: 4,
    expectedHeight: 520,
    requiredTestIds: [
      "billing-toggle",
      "price-team",
      "select-plan-team",
      "selected-plan-note"
    ],
    designSpec: `Wrap in <div class="sw-band sw-surface">.
Top header: <div class="sw-section-head"> with <div><div class="sw-eyebrow">TRANSPARENT SCALE</div><h2 class="sw-h2">Priced by the size of your swarm.</h2></div> and <button class="sw-btn sw-btn-sm" data-testid="billing-toggle" type="button">Annual billing (Save 20%)</button>.
Below: <div class="sw-pricing-grid"> with 3 <div class="sw-plan-card"> cards (middle card has class "sw-plan-card featured"):
- Starter ($0, up to 10 agents)
- Team (<div class="sw-plan-price" data-testid="price-team">$49/mo</div>, up to 500 agents, button <button class="sw-btn sw-btn-dark" data-testid="select-plan-team" type="button">Select Team</button>)
- Fleet (Custom, unlimited agents, VPC)
Below grid: <div class="sw-mono" style="margin-top:18px;font-size:12.5px;color:#5C6573" data-testid="selected-plan-note">Monthly billing active. Choose a plan to configure.</div>
In JS: billing-toggle switches price-team between "$49/mo" and "$39/mo" and updates button text; select-plan-team updates selected-plan-note with selected tier and billing mode.`,
    verifySpec: [
      {
        name: "Toggle Annual billing pricing",
        action: "click",
        selector: '[data-testid="billing-toggle"]',
        assertSelector: '[data-testid="price-team"]',
        expectChange: true
      },
      {
        name: "Select Team plan",
        action: "click",
        selector: '[data-testid="select-plan-team"]',
        assertSelector: '[data-testid="selected-plan-note"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "faq",
    title: "FAQ Accordion & Footer",
    order: 5,
    expectedHeight: 480,
    requiredTestIds: [
      "faq-trigger-0",
      "faq-panel-0",
      "faq-trigger-1",
      "faq-panel-1",
      "footer-email",
      "footer-submit",
      "footer-feedback"
    ],
    designSpec: `Wrap in <div class="sw-band">.
Header: <div class="sw-eyebrow">ENGINEERING FAQ</div><h2 class="sw-h2" style="margin-bottom:28px">How it works under the hood.</h2>
List: <div class="sw-faq-list"> with 3 <div class="sw-faq-item"> entries, each with <button class="sw-faq-trigger" data-testid="faq-trigger-0..2" type="button"> and <div class="sw-faq-panel" data-testid="faq-panel-0..2" hidden>.
Footer: <footer class="sw-footer-bar"> with brand + copyright on left, and <form class="sw-footer-form"> on right containing <input class="sw-input" type="email" data-testid="footer-email" placeholder="you@company.com">, <button class="sw-btn sw-btn-dark sw-btn-sm" data-testid="footer-submit" type="submit">Subscribe</button>, and <span class="sw-mono" style="font-size:12px;color:#0F766E" data-testid="footer-feedback"></span>.
In JS: clicking any faq-trigger toggles the hidden attribute on its matching faq-panel; submitting the form (e.preventDefault()) validates footer-email and writes confirmation into footer-feedback.`,
    verifySpec: [
      {
        name: "Expand FAQ item 1",
        action: "click",
        selector: '[data-testid="faq-trigger-0"]',
        assertSelector: '[data-testid="faq-panel-0"]',
        expectChange: true
      },
      {
        name: "Enter newsletter email",
        action: "type",
        selector: '[data-testid="footer-email"]',
        inputValue: "ops@swarm.dev"
      },
      {
        name: "Submit footer form",
        action: "click",
        selector: '[data-testid="footer-submit"]',
        assertSelector: '[data-testid="footer-feedback"]',
        expectChange: true
      }
    ]
  }
];

export const EXTRA_SCALE_BLUEPRINTS: SectionBlueprint[] = [
  {
    sectionId: "architecture",
    title: "Execution Architecture Diagram",
    order: 3.5,
    expectedHeight: 360,
    requiredTestIds: ["arch-tab-locks", "arch-tab-cdp", "arch-detail"],
    designSpec: `Wrap in <div class="sw-band sw-surface">.
Header: <div class="sw-eyebrow">SYSTEM ARCHITECTURE</div><h2 class="sw-h2" style="margin-bottom:24px">Zero focus stealing, deterministic verification.</h2>
Include <div class="sw-tabs"> with 3 clickable <button class="sw-tab-btn" type="button"> tabs including data-testid="arch-tab-locks" ("Lock & DAG Coordinator") and data-testid="arch-tab-cdp" ("Isolated BrowserContexts") that dynamically update <div class="sw-card" data-testid="arch-detail" style="margin-top:20px">.`,
    verifySpec: [
      {
        name: "Inspect Isolated BrowserContexts tab",
        action: "click",
        selector: '[data-testid="arch-tab-cdp"]',
        assertSelector: '[data-testid="arch-detail"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "testimonials",
    title: "Engineering Case Studies",
    order: 4.5,
    expectedHeight: 320,
    requiredTestIds: ["case-filter-all", "case-filter-qa", "case-count"],
    designSpec: `Wrap in <div class="sw-band">.
Header: <div class="sw-section-head"> with <div><div class="sw-eyebrow">PRODUCTION TEAMS</div><h2 class="sw-h2">Shipped by real swarms.</h2></div> and <div class="sw-segmented"> containing <button class="sw-seg-btn active" data-testid="case-filter-all" type="button">All Teams</button> and <button class="sw-seg-btn" data-testid="case-filter-qa" type="button">QA Fleets</button>.
Below: <div class="sw-mono" style="font-size:12px;color:#5C6573;margin-bottom:16px" data-testid="case-count">Showing 3 deployments</div> and <div class="sw-pricing-grid"> with 3 crisp <div class="sw-card"> case study cards filtered dynamically by clicking the buttons.`,
    verifySpec: [
      {
        name: "Filter case studies by QA Fleets",
        action: "click",
        selector: '[data-testid="case-filter-qa"]',
        assertSelector: '[data-testid="case-count"]',
        expectChange: true
      }
    ]
  }
];

export function selectBlueprintsForSwarmSize(agentCount: number): SectionBlueprint[] {
  if (agentCount >= 12) {
    return [...CORE_BLUEPRINTS, ...EXTRA_SCALE_BLUEPRINTS].sort(
      (a, b) => a.order - b.order
    );
  }
  return [...CORE_BLUEPRINTS];
}
