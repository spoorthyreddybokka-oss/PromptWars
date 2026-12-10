import { useState } from 'react';
import type { CatalogItem, SpecimenKind } from '../types';

interface ItemMediaProps {
  item: Pick<CatalogItem, 'title' | 'photoUrl' | 'accessionCode' | 'category' | 'specimenKind' | 'type'>;
  aspectClass?: string;
  compact?: boolean;
}

function SpecimenIllustration({ kind }: { kind: SpecimenKind }) {
  switch (kind) {
    case 'bottle':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <rect x="46" y="16" width="28" height="10" rx="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M51 16V12C51 9.79 52.79 8 55 8H65C67.21 8 69 9.79 69 12V16" stroke="currentColor" strokeWidth="1.75" />
          <path d="M44 32C44 28.69 46.69 26 50 26H70C73.31 26 76 28.69 76 32V98C76 103.52 71.52 108 66 108H54C48.48 108 44 103.52 44 98V32Z" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
          <line x1="44" y1="42" x2="76" y2="42" stroke="currentColor" strokeWidth="1.25" strokeOpacity="0.45" />
          <path d="M53 74L67 60M67 74L53 60" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="60" cy="67" r="11" stroke="#B45309" strokeWidth="1.25" strokeDasharray="2 2" />
        </svg>
      );
    case 'keys':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <circle cx="48" cy="36" r="15" stroke="#B45309" strokeWidth="2.2" />
          <circle cx="48" cy="36" r="10" stroke="#B45309" strokeWidth="1" strokeOpacity="0.45" />
          <rect x="61" y="45" width="22" height="34" rx="5" transform="rotate(-14 61 45)" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="71" cy="54" r="2.2" fill="currentColor" />
          <path d="M44 51L34 94M34 94L42 96M36 85L43 87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M53 51L57 96" stroke="#B45309" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M51 96L57 86L63 96" stroke="#B45309" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'calculator':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <rect x="30" y="14" width="60" height="92" rx="7" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
          <rect x="38" y="24" width="44" height="24" rx="2.5" fill="#FAF9F6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M42 42C48 39 54 29 60 35C66 41 72 30 78 28" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
          {[58, 69, 80, 91].map((y) =>
            [40, 52, 64, 76].map((x) => (
              <rect
                key={`${x}-${y}`}
                x={x - 3}
                y={y}
                width="7"
                height="5"
                rx="1.2"
                fill="currentColor"
                fillOpacity={y === 58 ? 0.55 : 0.35}
              />
            ))
          )}
        </svg>
      );
    case 'laptop':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <rect x="22" y="28" width="76" height="50" rx="4" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
          <path d="M14 82H106L100 90H20L14 82Z" fill="#FAF9F6" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M55 46C60 40 66 42 64 50C59 54 53 52 55 46Z" stroke="#B45309" strokeWidth="1.5" />
        </svg>
      );
    case 'headphones':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <path d="M26 66V58C26 39.22 41.22 24 60 24C78.78 24 94 39.22 94 58V66" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="20" y="60" width="16" height="30" rx="8" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
          <rect x="84" y="60" width="16" height="30" rx="8" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case 'glasses':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <circle cx="38" cy="60" r="16" fill="#E8E4D9" stroke="#B45309" strokeWidth="2" />
          <circle cx="82" cy="60" r="16" fill="#E8E4D9" stroke="#B45309" strokeWidth="2" />
          <path d="M54 58C56.5 55 63.5 55 66 58" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="58" x2="22" y2="58" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="98" y1="58" x2="104" y2="58" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#57534E]" fill="none" aria-hidden="true">
          <rect x="28" y="32" width="64" height="56" rx="6" fill="#E8E4D9" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="60" cy="60" r="14" stroke="#B45309" strokeWidth="1.75" />
          <line x1="42" y1="44" x2="78" y2="44" stroke="currentColor" strokeWidth="1.25" strokeOpacity="0.45" />
        </svg>
      );
  }
}

export function ItemMedia({ item, aspectClass = 'aspect-[4/3]', compact = false }: ItemMediaProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (item.photoUrl && !imgFailed) {
    return (
      <div className={`relative w-full overflow-hidden bg-[#F3F1EC] ${aspectClass}`}>
        <img
          src={item.photoUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden bg-[#F3F1EC] ${aspectClass} ${
        compact ? 'p-3' : 'p-5'
      }`}
      aria-label={`Archival specimen for ${item.title}`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, #D6CFC2 1px, transparent 0)',
          backgroundSize: '18px 18px',
        }}
      />
      <div className="relative flex items-center justify-between font-mono text-[11px] text-[#6B655D] tabular-nums">
        <span>{item.accessionCode}</span>
        <span>{item.category}</span>
      </div>
      <div className="relative flex flex-1 items-center justify-center">
        <div className={compact ? 'scale-75' : ''}>
          <SpecimenIllustration kind={item.specimenKind} />
        </div>
      </div>
      {!compact && (
        <div className="relative flex items-center justify-between border-t border-[#E5E1D8] pt-2 text-[11px] text-[#6B655D]">
          <span>Catalog record</span>
          <span className="font-mono">No photo attached</span>
        </div>
      )}
    </div>
  );
}
