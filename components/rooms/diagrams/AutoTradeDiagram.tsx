/* AutoTrade V4's architecture, drawn by hand for its case study. Each <g data-stage="n"> is one
   stage; the case-study page draws `.draw` strokes and fades in `.lbl` labels stage by stage. */

export function AutoTradeDiagram({ className }: { className?: string }) {
  return (
    <svg data-diagram className={className} viewBox="0 0 1200 640" role="img" aria-label="AutoTrade V4 architecture diagram">
      <defs>
        <marker id="bp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#d6e6ff" />
        </marker>
      </defs>

      {/* container frames: x4 */}
      <g data-frame>
        {[3, 2, 1, 0].map((k) => (
          <rect key={k} className="draw" x={20 + k * 8} y={40 + k * 8} width={1160 - k * 16} height={560 - k * 16} rx="6" style={{ strokeOpacity: k ? 0.18 : 0.45 }} />
        ))}
      </g>
      <text x="44" y="72" fill="rgba(214,230,255,0.62)" fontSize="12" letterSpacing="2" style={{ fontFamily: 'var(--font-geist-mono)' }}>
        ×4 ISOLATED CONTAINERS · RAILWAY
      </text>

      {/* 1 market data */}
      <g data-stage="1">
        <rect className="draw" x="50" y="270" width="170" height="96" rx="4" />
        <text className="lbl" x="66" y="304">
          MARKET DATA
        </text>
        <text className="lbl sub" x="66" y="328">
          equities · lev. ETFs
        </text>
        <text className="lbl sub" x="66" y="348">
          spot crypto
        </text>
        <path className="draw" d="M220,318 L270,318" markerEnd="url(#bp-arrow)" />
      </g>

      {/* 2 agent layer */}
      <g data-stage="2">
        <rect className="draw" x="272" y="270" width="200" height="96" rx="4" />
        <text className="lbl" x="288" y="304">
          AGENT LAYER
        </text>
        <text className="lbl sub" x="288" y="328">
          LLM signals +
        </text>
        <text className="lbl sub" x="288" y="348">
          multi-agent consensus
        </text>
        <rect className="draw" x="272" y="410" width="94" height="58" rx="4" />
        <rect className="draw" x="378" y="410" width="94" height="58" rx="4" />
        <text className="lbl sub" x="284" y="436">
          PAPER
        </text>
        <text className="lbl tiny" x="284" y="454">
          open-weight
        </text>
        <text className="lbl sub" x="390" y="436">
          LIVE
        </text>
        <text className="lbl tiny" x="390" y="454">
          paid models
        </text>
        <path className="draw" d="M319,366 L319,410 M425,366 L425,410" />
        <text className="lbl hand" x="270" y="520">
          92% cheaper LLM bill
        </text>
        <path className="draw" d="M472,318 L528,318" markerEnd="url(#bp-arrow)" />
      </g>

      {/* 3 risk core */}
      <g data-stage="3">
        <rect className="draw" x="530" y="226" width="230" height="186" rx="4" />
        <text className="lbl" x="546" y="258">
          RISK CORE
        </text>
        <text className="lbl sub" x="546" y="280">
          9 synchronous gates
        </text>
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} className="draw" x={556 + (i % 3) * 64} y={296 + Math.floor(i / 3) * 34} width="50" height="24" rx="2" />
        ))}
        <path className="draw" d="M530,440 L760,440 M530,432 L530,448 M760,432 L760,448" />
        <text className="lbl tiny" x="580" y="462">
          ≤ 1.5% EXPOSURE / TRADE
        </text>
        <path className="draw" d="M760,318 L808,318" markerEnd="url(#bp-arrow)" />
      </g>

      {/* 4 settlement & execution */}
      <g data-stage="4">
        <rect className="draw" x="530" y="96" width="230" height="74" rx="4" />
        <text className="lbl" x="546" y="128">
          T+1 LEDGER
        </text>
        <text className="lbl sub" x="546" y="150">
          Reg-T settled cash
        </text>
        <path className="draw" d="M645,170 L645,224" markerEnd="url(#bp-arrow)" />
        <rect className="draw" x="810" y="270" width="170" height="96" rx="4" />
        <text className="lbl" x="826" y="304">
          EXECUTION
        </text>
        <text className="lbl sub" x="826" y="328">
          OTO bracket orders
        </text>
        <text className="lbl sub" x="826" y="348">
          stop validation
        </text>
        <path className="draw" d="M980,318 L1028,318" markerEnd="url(#bp-arrow)" />
        <rect className="draw" x="1030" y="270" width="128" height="96" rx="4" />
        <text className="lbl" x="1046" y="304">
          BROKER
        </text>
        <text className="lbl sub" x="1046" y="328">
          live / paper
        </text>
        <text className="lbl hand" x="540" y="204">
          no Good Faith Violations on $500
        </text>
      </g>

      {/* 5 monitoring */}
      <g data-stage="5">
        <rect className="draw" x="990" y="96" width="168" height="80" rx="4" />
        <text className="lbl" x="1006" y="128">
          DASHBOARD
        </text>
        <text className="lbl sub" x="1006" y="150">
          SSE · WebAuthn
        </text>
        <path className="draw dashed" d="M1074,176 L1074,268" />
        <rect className="draw" x="810" y="470" width="170" height="74" rx="4" />
        <text className="lbl" x="826" y="502">
          CIRCUIT BREAKERS
        </text>
        <text className="lbl sub" x="826" y="524">
          market-open blackouts
        </text>
        <path className="draw dashed" d="M895,470 L895,368" markerEnd="url(#bp-arrow)" />
        <text className="lbl hand" x="1000" y="520">
          1,400+ pytest
        </text>
      </g>
    </svg>
  );
}
