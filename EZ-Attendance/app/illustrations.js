import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

const orange = '#FF9F1C';
const soft = '#EFEAF6';

function Picture({ children }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 280" aria-hidden>
      <Circle cx="160" cy="140" r="132" fill={colors.accent} />
      {children}
    </Svg>
  );
}

/** The logo's mark: a QR code whose fourth corner is a tick. Drawn 96 units wide. */
function Mark({ x, y, scale, color = colors.primary }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      {[[0, 0], [54, 0], [0, 54]].map(([left, top]) => (
        <G key={`${left}-${top}`}>
          <Rect x={left + 4} y={top + 4} width="32" height="32" rx="9" fill="none" stroke={color} strokeWidth="8" />
          <Rect x={left + 14} y={top + 14} width="12" height="12" rx="3.5" fill={color} />
        </G>
      ))}
      <Path d="M56 75 L69 88 L92 58" fill="none" stroke={orange} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

function Tick({ x, y, color }) {
  return <Path d={`M${x} ${y} l5 5 l9 -11`} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />;
}

export function ScanPicture() {
  return (
    <Picture>
      <Rect x="98" y="22" width="124" height="236" rx="22" fill={colors.primary} />
      <Rect x="106" y="30" width="108" height="220" rx="15" fill="white" />
      <Rect x="144" y="38" width="32" height="6" rx="3" fill={colors.primary} />
      <Path d="M118 92 V80 Q118 72 126 72 H138 M182 72 H194 Q202 72 202 80 V92 M202 136 V148 Q202 156 194 156 H182 M138 156 H126 Q118 156 118 148 V136" fill="none" stroke={orange} strokeWidth="5" strokeLinecap="round" />
      <Mark x={131} y={85} scale={0.6} />
      <Rect x="122" y="180" width="76" height="8" rx="4" fill={colors.accent} />
      <Rect x="134" y="196" width="52" height="8" rx="4" fill={soft} />
      <Rect x="122" y="218" width="76" height="20" rx="10" fill={colors.primary} />
    </Picture>
  );
}

export function RecordPicture() {
  const units = [[92, 0.9, colors.present], [144, 0.75, colors.present], [196, 0.4, colors.absent]];
  return (
    <Picture>
      <Rect x="66" y="30" width="188" height="220" rx="18" fill="white" />
      <Path d="M66 74 V48 Q66 30 84 30 H236 Q254 30 254 48 V74 Z" fill={colors.primary} />
      <Rect x="84" y="47" width="84" height="10" rx="5" fill="white" />
      <Circle cx="231" cy="52" r="8" fill={orange} />
      {units.map(([y, share, color]) => (
        <G key={y}>
          <Rect x="84" y={y} width="88" height="9" rx="4.5" fill={colors.accent} />
          <Rect x="84" y={y + 18} width="118" height="12" rx="6" fill={soft} />
          <Rect x="84" y={y + 18} width={118 * share} height="12" rx="6" fill={color} />
          {color === colors.present
            ? <Tick x={219} y={y + 23} color={color} />
            : <Path d={`M220 ${y + 18} l12 12 m0 -12 l-12 12`} stroke={color} strokeWidth="4" strokeLinecap="round" />}
        </G>
      ))}
    </Picture>
  );
}

export function LecturerPicture() {
  return (
    <Picture>
      <Rect x="44" y="34" width="232" height="142" rx="14" fill={colors.primary} />
      <Rect x="53" y="43" width="214" height="124" rx="8" fill="white" />
      <Mark x={70} y={62} scale={0.9} />
      {[66, 96, 126].map((y) => (
        <G key={y}>
          <Circle cx="184" cy={y + 6} r="8" fill={colors.accent} />
          <Rect x="199" y={y + 2} width="30" height="8" rx="4" fill={soft} />
          <Tick x={238} y={y + 6} color={colors.present} />
        </G>
      ))}
      {[82, 160, 238].map((x) => (
        <G key={x}>
          <Circle cx={x} cy="206" r="16" fill={x === 160 ? orange : colors.primary} />
          <Path d={`M${x - 28} 256 V252 Q${x - 28} 228 ${x} 228 Q${x + 28} 228 ${x + 28} 252 V256 Z`} fill={x === 160 ? orange : colors.primary} />
        </G>
      ))}
    </Picture>
  );
}
