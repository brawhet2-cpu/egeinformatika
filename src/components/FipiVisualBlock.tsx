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
        <div className="overflow-x-auto rounded-2xl border border-[#789FA7]/30 bg-[#0F1619]">
          <table className="w-full text-center font-mono text-sm tabular-nums border-collapse">
            <thead>
              <tr className="bg-[#182428] border-b border-[#789FA7]/25">
                {visual.headers.map((h, i) => (
                  <th
                    key={i}
                    className={`py-2.5 px-4 font-bold ${
                      i === visual.headers.length - 1
                        ? 'text-[#DCEEEF] border-l border-[#789FA7]/30 bg-[#1E2E34]'
                        : 'text-[#9AC0C6]'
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
                  className="border-t border-[#789FA7]/15 hover:bg-[#162226] transition-colors"
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-4 ${
                        cIdx === row.length - 1
                          ? 'font-bold text-[#EEF7F7] border-l border-[#789FA7]/30 bg-[#142024]'
                          : cell === ''
                          ? 'text-[#46646C]'
                          : 'text-[#EEF7F7] font-semibold'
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
        {visual.caption && <p className="text-xs text-[#9AC0C6]">{visual.caption}</p>}
      </div>
    );
  }

  if (visual.kind === 'algorithm') {
    return (
      <div className="rounded-2xl border border-[#789FA7]/35 bg-[#0F1619] overflow-hidden">
        <div className="px-4 py-2 bg-[#162226] border-b border-[#789FA7]/20 text-xs font-semibold text-[#BDD9DC]">
          {visual.title}
        </div>
        <div className="p-4 font-mono text-xs sm:text-sm space-y-1 text-[#EEF7F7] overflow-x-auto">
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
                  isKeyword ? 'text-[#DCEEEF] font-semibold' : 'text-[#BDD9DC]'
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
        <div className="overflow-x-auto rounded-2xl border border-[#789FA7]/30 bg-[#0F1619]">
          <table className="w-full text-center font-mono text-xs sm:text-sm tabular-nums border-collapse">
            <thead>
              <tr className="bg-[#182428] border-b border-[#789FA7]/25">
                {visual.headers.map((h, i) => (
                  <th
                    key={i}
                    className={`py-2.5 px-3 font-bold ${
                      i === 0 ? 'text-left text-[#9AC0C6] bg-[#141E22]' : 'text-[#EEF7F7]'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visual.rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-t border-[#789FA7]/15">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-3 ${
                        cIdx === 0
                          ? 'text-left font-semibold text-[#9AC0C6] bg-[#141E22]'
                          : cell === '?'
                          ? 'font-bold text-[#DCEEEF] bg-[#1F3137]'
                          : 'text-[#EEF7F7]'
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
        {visual.caption && <p className="text-xs text-[#9AC0C6]">{visual.caption}</p>}
      </div>
    );
  }

  if (visual.kind === 'graph') {
    const nodeMap = new Map(visual.nodes.map((n) => [n.id, n]));
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Interactive Weight Matrix */}
          <div className="md:col-span-7 overflow-x-auto rounded-2xl border border-[#789FA7]/30 bg-[#0F1619]">
            <table className="w-full text-center font-mono text-xs tabular-nums border-collapse h-full">
              <thead>
                <tr className="bg-[#182428] border-b border-[#789FA7]/25">
                  <th className="py-2 px-2.5 text-[#789FA7]"> </th>
                  {visual.matrixHeaders.map((h) => (
                    <th key={h} className="py-2 px-2.5 font-bold text-[#BDD9DC]">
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
                    className={`border-t border-[#789FA7]/15 transition-colors ${
                      hoveredRow === rIdx ? 'bg-[#1D2D33]' : ''
                    }`}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`py-2 px-2.5 ${
                          cIdx === 0
                            ? 'font-bold text-[#BDD9DC] bg-[#141E22] border-r border-[#789FA7]/20'
                            : cell === '—'
                            ? 'text-[#3D565E]'
                            : 'text-[#EEF7F7] font-semibold'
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
          <div className="md:col-span-5 rounded-2xl border border-[#789FA7]/30 bg-[#0F1619] p-3 flex items-center justify-center">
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
                    stroke="#789FA7"
                    strokeWidth="2.4"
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
                    fill="#1C2E34"
                    stroke="#BDD9DC"
                    strokeWidth="2.2"
                  />
                  <text
                    x={node.x}
                    y={node.y + 5}
                    textAnchor="middle"
                    fill="#EEF7F7"
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="ui-sans-serif, system-ui, sans-serif"
                  >
                    {node.id}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
        {visual.caption && <p className="text-xs text-[#9AC0C6]">{visual.caption}</p>}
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
    <div className="rounded-2xl border border-[#789FA7]/30 bg-[#0F1619] overflow-hidden">
      <div className="px-4 py-2 bg-[#162226] border-b border-[#789FA7]/20 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#BDD9DC]">{visual.label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#9AC0C6] hover:text-white transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Скопировано' : 'Копировать'}</span>
        </button>
      </div>
      <div className="p-3.5 font-mono text-xs text-[#DCEEEF] break-all leading-relaxed">
        {visual.preview}
      </div>
      {visual.note && (
        <div className="px-4 py-2 border-t border-[#789FA7]/15 text-[11px] text-[#9AC0C6]">
          {visual.note}
        </div>
      )}
    </div>
  );
}
