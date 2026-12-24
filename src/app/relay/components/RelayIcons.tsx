import type { TaskIconType } from "../data";

interface IconProps {
  className?: string;
  size?: number;
}

export function RelayLogoMark({ className, size = 28 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="6" fill="#111214" />
      <rect x="6" y="8" width="13" height="5" rx="1.5" fill="#F6F4EE" />
      <path
        d="M16.5 13V16.5H15.5V19"
        stroke="#F2B818"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <rect x="13" y="19" width="13" height="5" rx="1.5" fill="#1647D6" />
      <circle cx="19" cy="10.5" r="2" fill="#E8543E" />
    </svg>
  );
}

export function TaskGlyph({
  kind,
  size = 13,
  className,
}: {
  kind: TaskIconType;
  size?: number;
  className?: string;
}) {
  switch (kind) {
    case "design":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <rect x="2.2" y="2.2" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="11.3" cy="11.3" r="2.7" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.5 4.7H13.5M2.5 11.3H6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      );
    case "code":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M5.5 4.5L2 8L5.5 11.5M10.5 4.5L14 8L10.5 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      );
    case "spec":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M3 3.5H13M3 8H10.5M3 12.5H8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      );
    case "qa":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M3 8.4L6.3 11.6L13 4.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" />
        </svg>
      );
    case "flag":
    case "launch":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M8 2.2L13.8 8L8 13.8L2.2 8L8 2.2Z" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
  }
}

export function TimelineViewIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="3" width="6.5" height="2.4" rx="0.8" fill="currentColor" />
      <rect x="5" y="6.8" width="8.5" height="2.4" rx="0.8" fill="currentColor" />
      <rect x="3.5" y="10.6" width="6" height="2.4" rx="0.8" fill="currentColor" />
    </svg>
  );
}

export function WorkloadViewIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <circle cx="5.5" cy="5.5" r="2.3" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2 13C2.3 10.7 3.7 9.6 5.5 9.6C7.3 9.6 8.7 10.7 9 13" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.5 5H14M10.5 8H14M10.5 11H13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
    </svg>
  );
}

export function MilestoneViewIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M8 2.2L12.8 7L8 11.8L3.2 7L8 2.2Z" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2.5 14H13.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
    </svg>
  );
}

export function LinkChainIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M2.5 4.5H7.5V11.5H13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
      <path d="M11.2 9.2L13.5 11.5L11.2 13.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

export function PlusIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M8 3V13M3 8H13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function CloseIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function ExpandIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M10 2.5H13.5V6M6 13.5H2.5V10M13.5 2.5L9.2 6.8M2.5 13.5L6.8 9.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

export function SidebarToggleIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6 2.5V13.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function ChevronIcon({
  size = 13,
  rotated = false,
  className,
}: IconProps & { rotated?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{
        transform: rotated ? "rotate(90deg)" : "rotate(0deg)",
        transition: "transform 160ms ease",
      }}
    >
      <path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function CheckIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M2.8 8.4L6.2 11.8L13.2 4.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" />
    </svg>
  );
}

export function MenuIcon({ size = 20, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M3 5.5H17M3 10H17M3 14.5H17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" />
    </svg>
  );
}

export function ResetIcon({ size = 13, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M3.2 5.5A5.5 5.5 0 1 1 3 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
      <path d="M2.5 2.5V6H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

export function PillarDiagramDependencies() {
  return (
    <svg viewBox="0 0 260 88" fill="none" aria-hidden="true" style={{ width: "100%", height: "auto", display: "block" }}>
      <line x1="52" y1="0" x2="52" y2="88" stroke="#E4E0D5" strokeWidth="1" />
      <line x1="128" y1="0" x2="128" y2="88" stroke="#E4E0D5" strokeWidth="1" />
      <line x1="204" y1="0" x2="204" y2="88" stroke="#E4E0D5" strokeWidth="1" />
      <line x1="158" y1="0" x2="158" y2="88" stroke="#E8543E" strokeWidth="1.2" strokeDasharray="3 3" />
      <rect x="14" y="14" width="84" height="16" rx="3" fill="#F2B818" />
      <rect x="14" y="14" width="60" height="16" rx="3" fill="#DCA20E" opacity="0.35" />
      <path d="M98 22H112V44H122" stroke="#111214" strokeWidth="1.5" />
      <path d="M119 40.5L123 44L119 47.5" stroke="#111214" strokeWidth="1.5" />
      <rect x="124" y="36" width="88" height="16" rx="3" fill="#1647D6" />
      <path d="M212 44H224V66H230" stroke="#E8543E" strokeWidth="1.5" />
      <path d="M236 58L244 66L236 74L228 66L236 58Z" fill="#E8543E" />
    </svg>
  );
}

export function PillarDiagramCapacity() {
  return (
    <svg viewBox="0 0 260 88" fill="none" aria-hidden="true" style={{ width: "100%", height: "auto", display: "block" }}>
      <line x1="0" y1="29" x2="260" y2="29" stroke="#E4E0D5" strokeWidth="1" />
      <line x1="0" y1="59" x2="260" y2="59" stroke="#E4E0D5" strokeWidth="1" />
      <line x1="196" y1="6" x2="196" y2="82" stroke="#111214" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="18" cy="15" r="8" fill="#1647D6" />
      <rect x="36" y="9" width="128" height="12" rx="2.5" fill="#1647D6" />
      <rect x="168" y="9" width="24" height="12" rx="2.5" fill="#DCE4FB" />

      <circle cx="18" cy="44" r="8" fill="#111214" />
      <rect x="36" y="38" width="160" height="12" rx="2.5" fill="#111214" />
      <rect x="198" y="38" width="44" height="12" rx="2.5" fill="#E8543E" />

      <circle cx="18" cy="73" r="8" fill="#F2B818" />
      <rect x="36" y="67" width="106" height="12" rx="2.5" fill="#F2B818" />
      <rect x="146" y="67" width="46" height="12" rx="2.5" fill="#F6EAC0" />
    </svg>
  );
}

export function PillarDiagramViews() {
  return (
    <svg viewBox="0 0 260 88" fill="none" aria-hidden="true" style={{ width: "100%", height: "auto", display: "block" }}>
      <rect x="8" y="10" width="76" height="68" rx="4" fill="#FFFFFF" stroke="#D5D0C3" />
      <rect x="16" y="20" width="42" height="7" rx="1.5" fill="#1647D6" />
      <rect x="28" y="34" width="46" height="7" rx="1.5" fill="#111214" />
      <rect x="20" y="48" width="36" height="7" rx="1.5" fill="#F2B818" />
      <rect x="44" y="62" width="28" height="7" rx="1.5" fill="#E8543E" />

      <rect x="92" y="10" width="76" height="68" rx="4" fill="#FFFFFF" stroke="#1647D6" strokeWidth="1.4" />
      <rect x="100" y="21" width="14" height="14" rx="7" fill="#1647D6" />
      <rect x="120" y="24" width="38" height="8" rx="1.5" fill="#1647D6" opacity="0.24" />
      <rect x="100" y="42" width="14" height="14" rx="7" fill="#E8543E" />
      <rect x="120" y="45" width="40" height="8" rx="1.5" fill="#E8543E" />
      <rect x="100" y="62" width="58" height="6" rx="1.5" fill="#ECE9E0" />

      <rect x="176" y="10" width="76" height="68" rx="4" fill="#FFFFFF" stroke="#D5D0C3" />
      <path d="M192 24L198 30L192 36L186 30L192 24Z" fill="#E8543E" />
      <rect x="206" y="27" width="36" height="6" rx="1.5" fill="#111214" />
      <path d="M192 44L198 50L192 56L186 50L192 44Z" fill="#1647D6" />
      <rect x="206" y="47" width="30" height="6" rx="1.5" fill="#686B73" />
      <path d="M192 64L198 70L192 76L186 70L192 64Z" fill="#F2B818" />
      <rect x="206" y="67" width="24" height="6" rx="1.5" fill="#B5B0A3" />
    </svg>
  );
}
