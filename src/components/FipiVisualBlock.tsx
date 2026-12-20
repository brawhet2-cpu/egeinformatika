import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { FipiVisual } from '../types';

interface FipiVisualBlockProps {
  visual: FipiVisual;
}

export function FipiVisualBlock({ visual }: FipiVisualBlockProps) {
  const [copied, setCopied] = useState(false);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);

  if (visual.kind === 'truth_table') {
    return (
      <div className="space-y-2">
        <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D0E10]">
          <table className="w-full text-center font-mono text-sm tabular-nums border-collapse">
            <thead>
              <tr className="bg-[#141619] border-b border-white/[0.08]">
                {visual.headers.map((h, i) => (
                  <th
                    key={i}
                    className={`py-2.5 px-4 font-medium ${
                      i === visual.headers.length - 1
                        ? 'text-[#79C2C4] border-l border-white/[0.08] bg-[#17191C]'
                        : 'text-[#9BA1A8]'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visual.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-t border-white/[0.06] hover:bg-[#17191C] transition-colors"
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-4 ${
                        cIdx === row.length - 1
                          ? 'font-medium text-[#ECEEF0] border-l border-white/[0.08] bg-[#141619]'
                          : cell === ''
                          ? 'text-[#525760]'
                          : 'text-[#ECEEF0]'
                      }`}
                    >
                      {cell === '' ? '·' : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visual.caption && <p className="text-xs text-[#9BA1A8]">{visual.caption}</p>}
      </div>
    );
  }

  if (visual.kind === 'algorithm') {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#0D0E10] overflow-hidden">
        <div className="px-4 py-2 bg-[#141619] border-b border-white/[0.08] text-xs font-medium text-[#9BA1A8]">
          {visual.title}
        </div>
        <div className="p-4 font-mono text-xs sm:text-sm space-y-1 text-[#ECEEF0] overflow-x-auto">
          {visual.lines.map((line, i) => {
            const trimmed = line.trim();
            const isKeyword =
              trimmed.startsWith('НАЧАЛО') ||
              trimmed.startsWith('КОНЕЦ') ||
              trimmed.startsWith('ПОКА') ||
              trimmed.startsWith('ЕСЛИ');
            return (
              <div
                key={i}
                className={`whitespace-pre leading-relaxed ${
                  isKeyword ? 'text-[#79C2C4] font-medium' : 'text-[#D8DDE2]'
                }`}
              >
                {line}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (visual.kind === 'code_table') {
    return (
      <div className="space-y-2">
        <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D0E10]">
          <table className="w-full text-center font-mono text-xs sm:text-sm tabular-nums border-collapse">
            <thead>
              <tr className="bg-[#141619] border-b border-white/[0.08]">
                {visual.headers.map((h, i) => (
                  <th
                    key={i}
                    className={`py-2.5 px-3 font-medium ${
                      i === 0 ? 'text-left text-[#9BA1A8] bg-[#121417]' : 'text-[#ECEEF0]'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visual.rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-t border-white/[0.06]">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-3 ${
                        cIdx === 0
                          ? 'text-left font-medium text-[#9BA1A8] bg-[#121417]'
                          : cell === '?'
                          ? 'font-medium text-[#79C2C4] bg-[#1C2427]'
                          : 'text-[#ECEEF0]'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visual.caption && <p className="text-xs text-[#9BA1A8]">{visual.caption}</p>}
      </div>
    );
  }

  if (visual.kind === 'graph') {
    const nodeMap = new Map(visual.nodes.map((n) => [n.id, n]));
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Interactive Weight Matrix */}
          <div className="md:col-span-7 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D0E10]">
            <table className="w-full text-center font-mono text-xs tabular-nums border-collapse h-full">
              <thead>
                <tr className="bg-[#141619] border-b border-white/[0.08]">
                  <th className="py-2 px-2.5 text-[#727880]"> </th>
                  {visual.matrixHeaders.map((h) => (
                    <th key={h} className="py-2 px-2.5 font-medium text-[#9BA1A8]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visual.matrixRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    onMouseEnter={() => setHoveredRow(rIdx)}
                    onMouseLeave={() => setHoveredRow(null)}
                    className={`border-t border-white/[0.06] transition-colors ${
                      hoveredRow === rIdx ? 'bg-[#17191C]' : ''
                    }`}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`py-2 px-2.5 ${
                          cIdx === 0
                            ? 'font-medium text-[#9BA1A8] bg-[#121417] border-r border-white/[0.08]'
                            : cell === '—'
                            ? 'text-[#525760]'
                            : 'text-[#ECEEF0]'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Crisp SVG Road Graph */}
          <div className="md:col-span-5 rounded-xl border border-white/[0.08] bg-[#0D0E10] p-3 flex items-center justify-center">
            <svg
              viewBox="0 0 300 240"
              className="w-full max-w-[280px] h-auto"
              role="img"
              aria-label="Схема дорог графа"
            >
              {visual.edges.map(([a, b], idx) => {
                const n1 = nodeMap.get(a);
                const n2 = nodeMap.get(b);
                if (!n1 || !n2) return null;
                return (
                  <line
                    key={idx}
                    x1={n1.x}
                    y1={n1.y}
                    x2={n2.x}
                    y2={n2.y}
                    stroke="#727880"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                );
              })}
              {visual.nodes.map((node) => (
                <g key={node.id}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="17"
                    fill="#17191C"
                    stroke="#79C2C4"
                    strokeWidth="1.8"
                  />
                  <text
                    x={node.x}
                    y={node.y + 4.5}
                    textAnchor="middle"
                    fill="#ECEEF0"
                    fontSize="13"
                    fontWeight="500"
                    fontFamily="'IBM Plex Sans', sans-serif"
                  >
                    {node.id}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
        {visual.caption && <p className="text-xs text-[#9BA1A8]">{visual.caption}</p>}
      </div>
    );
  }

  // dataset
  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(visual.preview).catch(() => {});
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0D0E10] overflow-hidden">
      <div className="px-4 py-2 bg-[#141619] border-b border-white/[0.08] flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#9BA1A8]">{visual.label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#9BA1A8] hover:text-[#ECEEF0] transition-colors cursor-pointer"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[#4CC38A]" strokeWidth={1.5} />
          ) : (
            <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
          )}
          <span>{copied ? 'Скопировано' : 'Копировать'}</span>
        </button>
      </div>
      <div className="p-3.5 font-mono text-xs text-[#ECEEF0] break-all leading-relaxed">
        {visual.preview}
      </div>
      {visual.note && (
        <div className="px-4 py-2 border-t border-white/[0.06] text-[11px] text-[#9BA1A8]">
          {visual.note}
        </div>
      )}
    </div>
  );
}
