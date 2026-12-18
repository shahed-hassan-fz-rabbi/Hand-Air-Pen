import type { BoardDocument, StrokeObject, TextObject } from "@/lib/board-document";

export function BoardThumbnail({ document }: { document: BoardDocument }) {
  return (
    <svg viewBox="-430 -230 860 460" className="h-full w-full" role="img" aria-label={`${document.title} board preview`}>
      <rect x="-430" y="-230" width="860" height="460" fill={document.board.background_color.length === 9 ? `#${document.board.background_color.slice(3)}` : document.board.background_color} />
      {document.board.pattern !== "plain" && <path d="M-430 -120H430 M-430 0H430 M-430 120H430 M-280 -230V230 M-140 -230V230 M0 -230V230 M140 -230V230 M280 -230V230" stroke="#d7e5e3" strokeWidth="1" opacity=".7" />}
      {document.items.map((item, index) => item.type === "text"
        ? <TextPreview key={index} item={item} />
        : <StrokePreview key={index} item={item} />)}
    </svg>
  );
}

function TextPreview({ item }: { item: TextObject }) {
  const [x, y] = item.position;
  return <g transform={`translate(${x} ${y})`}>
    {item.background_color && <rect x="0" y="0" width={item.text_width ?? 180} height={Math.max(64, item.font_size * 3.2)} rx="8" fill={item.background_color.length === 9 ? `#${item.background_color.slice(3)}` : item.background_color} />}
    <rect x="12" y="18" width={Math.min(130, Math.max(52, item.text.length * 5))} height="5" rx="2.5" fill={item.color.length === 9 ? `#${item.color.slice(3)}` : item.color} opacity=".8" />
    <rect x="12" y="34" width="92" height="3" rx="1.5" fill="#758d90" opacity=".42" />
  </g>;
}

function StrokePreview({ item }: { item: StrokeObject }) {
  const [x, y] = item.position;
  if (item.type === "rectangle" && item.points.length > 1) {
    const [a, b] = item.points;
    return <rect x={x + Math.min(a[0], b[0])} y={y + Math.min(a[1], b[1])} width={Math.abs(b[0] - a[0])} height={Math.abs(b[1] - a[1])} fill="none" stroke={item.color.length === 9 ? `#${item.color.slice(3)}` : item.color} strokeWidth={item.width} opacity={item.opacity} />;
  }
  return <polyline points={item.points.map(([px, py]) => `${x + px},${y + py}`).join(" ")} fill="none" stroke={item.color.length === 9 ? `#${item.color.slice(3)}` : item.color} strokeWidth={item.width} strokeLinecap="round" strokeLinejoin="round" opacity={item.opacity} />;
}
