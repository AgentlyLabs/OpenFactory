(()=>{const on=new URLSearchParams(location.search).get("glass")!=="0";if(!on)return;const set=()=>document.body&&document.body.classList.add("glass");if(document.body)set();else document.addEventListener("DOMContentLoaded",set);const AGENTS=`
    .list { border-right: 0; padding-left: 2px; }
    .jcard { background: rgba(255,255,255,.05); box-shadow: none; }
    .jcard.on { background: rgba(255,255,255,.09); box-shadow: none; }
    .ar:hover { background: rgba(255,255,255,.05); } .ar.on { background: rgba(255,255,255,.09); }
    .list .tm, .list .lh { color: #92928E; } .list .ar .t small { color: #A9A9A5; }
    .main { background: var(--sheet); border-radius: 10px 0 0 10px; box-shadow: -12px 12px 32px -20px rgba(0,0,0,.5); }
    .ap-host { background: var(--sheet); border-radius: 0 10px 10px 0; }
    .main:not(:has(~ .ap-host)) { border-radius: 10px; }
    .main:has(~ .ap-host) { border-radius: 10px 0 0 10px; } /* chat and side panel are one surface: no corners where they meet */
    /* the glass header and composer sit over the conversation; clip to the sheet's own rounded shape so no corner turns square */
    .main { clip-path: inset(0 round 10px); } .main:has(~ .ap-host) { clip-path: inset(0 round 10px 0 0 10px); }
    .ap-host { clip-path: inset(0 round 0 10px 10px 0); }
    /* depth inside the sheet: the conversation runs the full height and scrolls under a glass header and composer */
    .v-in { position: relative; }
    .v-in > .hd:has(+ .thread) { position: absolute; inset: 0 0 auto 0; z-index: 3; background: rgba(26,26,26,.62); -webkit-backdrop-filter: blur(24px) saturate(1.15); backdrop-filter: blur(24px) saturate(1.15); box-shadow: 0 .5px 0 rgba(255,255,255,.07); }
    .v-in > .hd + .thread { padding-top: 48px; scroll-padding-top: 56px; }
    .v-in > .thread:has(+ .cmp-foot) { padding-bottom: 118px; }
    .v-in > .cmp-foot { position: absolute; inset: auto 0 0 0; z-index: 3; background: none; pointer-events: none; }
    .v-in > .cmp-foot > * { pointer-events: auto; }
    .v-in > .cmp-foot .cmp { background: rgba(44,44,47,.66); -webkit-backdrop-filter: blur(24px) saturate(1.15); backdrop-filter: blur(24px) saturate(1.15); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.12), 0 10px 30px -12px rgba(0,0,0,.6); }`;const BRAIN=`
    .sheet { background: transparent !important; box-shadow: none !important; }
    .bn { border-right: 0; padding-left: 2px; }
    .bn-i { color: #C9C9C5; } .bn-i:hover { background: rgba(255,255,255,.05); } .bn-i.on { background: rgba(255,255,255,.09); }
    .bn-h, .bn-i small { color: #92928E; } .bn-i > svg { color: #A9A9A5; }
    .bx-main { background: var(--sheet); border-radius: 10px; box-shadow: inset 0 0 0 .5px rgba(255,255,255,.1), 0 12px 32px -8px rgba(0,0,0,.45); }`;const ORG=`
    .o4-main { position: relative; }
    .og-bar { position: absolute; inset: 0 0 auto 0; background: rgba(26,26,26,.62); -webkit-backdrop-filter: blur(24px) saturate(1.15); backdrop-filter: blur(24px) saturate(1.15); border-bottom: 0; box-shadow: 0 .5px 0 rgba(255,255,255,.07); }
    .og-stage { margin-top: 0; } .og-float { top: 70px; } @container ogm (min-width: 901px) { .og-xo { top: 70px; } } @container ogm (max-width: 900px) { .og-xo { top: auto; } }`;const PAGE=`.sheet { border-radius: 10px !important; box-shadow: inset 0 0 0 .5px rgba(255,255,255,.1), 0 12px 32px -8px rgba(0,0,0,.45) !important; }`;const ARTS=`
    .sheet { background: transparent !important; box-shadow: none !important; }
    .abx { gap: 0; }
    .abx .bn { border-right: 0; padding-left: 2px; }
    .abx .bn-i { color: #C9C9C5; } .abx .bn-i:hover { background: rgba(255,255,255,.05); } .abx .bn-i.on { background: rgba(255,255,255,.09); }
    .abx .bn-h, .abx .bn-i small { color: #92928E; } .abx .bn-i > svg { color: #A9A9A5; }
    .abx-main { background: var(--sheet); border-radius: 10px; box-shadow: inset 0 0 0 .5px rgba(255,255,255,.1), 0 12px 32px -8px rgba(0,0,0,.45); overflow: hidden; }`;const tick=()=>{document.querySelectorAll("#agents, .pgx").forEach(host=>{const r=host.shadowRoot;if(!r||r.getElementById("glass-css"))return;const s=document.createElement("style");s.id="glass-css";s.textContent=host.id==="agents"?AGENTS:host.id==="pg-artifacts"?PAGE+ARTS:host.id==="pg-brain"?PAGE+BRAIN+ORG:PAGE;r.appendChild(s)})};setInterval(tick,250)})();
