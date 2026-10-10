import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FileUp, Lock, Play, CheckCircle2, FileText } from 'lucide-react';
import { AppWindow, WIN } from '../components/AppWindow';
import { ChapterTag } from '../components/ChapterTag';
import { CommandBarMock } from '../components/CommandBarMock';
import { Cursor } from '../components/Cursor';
import { C, FONT, MONO } from '../theme';
import { clamp, ease } from '../lib';

/** Small status chip shown inside the app viewport. */
function Chip({ from, to, text, color = C.accent, icon, x = 'center', y = 24 }: { from: number; to: number; text: string; color?: string; icon?: React.ReactNode; x?: 'center' | 'right'; y?: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < from || f > to + 12) return null;
  const s = spring({ frame: f - from, fps, config: { damping: 13, stiffness: 180 } });
  const o = interpolate(f, [to, to + 12], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', top: y, ...(x === 'center' ? { left: '50%', transform: `translateX(-50%) scale(${s})` } : { right: 28, transform: `scale(${s})` }), opacity: o * s, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 22px', borderRadius: 999, background: 'rgba(10,12,15,0.94)', border: `1.5px solid ${color}`, color: C.fg, fontFamily: FONT, fontSize: 24, fontWeight: 600, boxShadow: `0 10px 40px rgba(0,0,0,0.6), 0 0 30px ${color}44`, whiteSpace: 'nowrap' }}>
      {icon}
      {text}
    </div>
  );
}

// ------------------------------------------------------------------ 01 Dashboard
export function Dashboard({ dur }: { dur: number }) {
  return (
    <AbsoluteFill>
      <AppWindow
        shots={[{ src: 'dashboard', from: 0 }]}
        cam={[
          { f: 0, cx: 0.5, cy: 0.5, z: 1 },
          { f: 55, cx: 0.5, cy: 0.5, z: 1 },
          { f: 90, cx: 0.485, cy: 0.49, z: 1.3 },
          { f: 175, cx: 0.485, cy: 0.49, z: 1.3 },
          { f: 210, cx: 0.38, cy: 0.72, z: 1.55 },
          { f: 290, cx: 0.38, cy: 0.72, z: 1.55 },
          { f: 320, cx: 0.72, cy: 0.72, z: 1.75 },
          { f: 385, cx: 0.72, cy: 0.72, z: 1.75 },
          { f: 415, cx: 0.9, cy: 0.32, z: 1.9 },
          { f: 470, cx: 0.9, cy: 0.32, z: 1.9 },
          { f: 505, cx: 0.5, cy: 0.5, z: 1.05 },
        ]}
        callouts={[
          { from: 100, to: 172, x: 0.485, y: 0.485, w: 0.685, h: 0.115, label: 'Live KPIs — from real data', side: 'bottom' },
          { from: 222, to: 288, x: 0.365, y: 0.73, w: 0.45, h: 0.37, label: 'Activity trends', side: 'top', color: C.violet },
          { from: 330, to: 382, x: 0.72, y: 0.72, w: 0.225, h: 0.37, label: 'AI insights · computed locally', side: 'left', color: C.amber },
          { from: 425, to: 470, x: 0.915, y: 0.3, w: 0.165, h: 0.42, label: 'AI Core panel', side: 'left', color: C.blue },
        ]}
      />
      <ChapterTag n="01" title="Command Center" dur={dur} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ 02 Voice command
export function VoiceScene({ dur }: { dur: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const partA = interpolate(f, [225, 255], [1, 0], clamp);
  const intent = spring({ frame: f - 185, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {f < 260 && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: partA, transform: `scale(${0.9 + 0.1 * partA})` }}>
          <div style={{ position: 'absolute', top: 150, fontSize: 60, fontWeight: 700, color: C.fg, letterSpacing: -1.3 }}>
            Just <span style={{ color: C.accent }}>speak</span>. Or type.
          </div>
          <CommandBarMock
            text="Create a project called Nexus"
            typeFrom={88}
            typeDur={62}
            status={[
              { f: 25, label: 'Listening…', color: C.accent },
              { f: 165, label: 'Processing…', color: C.violet },
              { f: 195, label: '✓ Project created', color: C.green },
            ]}
            width={1250}
          />
          <div style={{ position: 'absolute', top: 700, display: 'flex', gap: 16, opacity: intent, transform: `translateY(${(1 - intent) * 30}px)`, fontFamily: MONO, fontSize: 26 }}>
            <span style={{ padding: '10px 20px', borderRadius: 12, background: `${C.violet}1f`, border: `1.5px solid ${C.violet}`, color: C.violet }}>intent: create_project</span>
            <span style={{ padding: '10px 20px', borderRadius: 12, background: `${C.accent}1a`, border: `1.5px solid ${C.accent}`, color: C.accent }}>name: "Nexus"</span>
          </div>
        </AbsoluteFill>
      )}
      <Sequence from={250} layout="none">
        <AppWindow
          shots={[
            { src: 'cmd_nexus_typed', from: 0 },
            { src: 'cmd_nexus_done', from: 70, fade: 10 },
          ]}
          cam={[
            { f: 0, cx: 0.48, cy: 0.93, z: 1.5 },
            { f: 62, cx: 0.48, cy: 0.93, z: 1.5 },
            { f: 100, cx: 0.5, cy: 0.5, z: 1.0 },
            { f: 150, cx: 0.5, cy: 0.5, z: 1.0 },
            { f: 185, cx: 0.78, cy: 0.12, z: 1.8 },
          ]}
          callouts={[
            { from: 10, to: 60, x: 0.48, y: 0.962, w: 0.69, h: 0.055, label: 'Command bar', side: 'top' },
            { from: 110, to: 160, x: 0.17, y: 0.14, w: 0.2, h: 0.09, label: 'New project — instantly', side: 'bottom' },
            { from: 192, to: 255, x: 0.885, y: 0.047, w: 0.2, h: 0.07, label: 'Honest confirmation', side: 'bottom', color: C.green },
          ]}
        >
          <Cursor keys={[{ f: 28, x: 1150, y: 640 }, { f: 52, x: 1454, y: 816 }, { f: 60, x: 1454, y: 816, click: true }, { f: 95, x: 1300, y: 600 }]} />
        </AppWindow>
      </Sequence>
      <ChapterTag n="02" title="Voice & text commands" dur={dur} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ 04 Projects
export function ProjectsScene({ dur }: { dur: number }) {
  return (
    <AbsoluteFill>
      <AppWindow
        enterFrom="right"
        shots={[
          { src: 'projects', from: 0 },
          { src: 'projects_active', from: 150, fade: 12 },
        ]}
        cam={[
          { f: 0, cx: 0.5, cy: 0.5, z: 1 },
          { f: 35, cx: 0.5, cy: 0.5, z: 1 },
          { f: 70, cx: 0.42, cy: 0.3, z: 1.45 },
          { f: 152, cx: 0.42, cy: 0.3, z: 1.45 },
          { f: 190, cx: 0.4, cy: 0.25, z: 1.75 },
          { f: 300, cx: 0.4, cy: 0.25, z: 1.75 },
          { f: 345, cx: 0.5, cy: 0.5, z: 1.05 },
        ]}
        callouts={[
          { from: 75, to: 140, x: 0.235, y: 0.169, w: 0.2, h: 0.048, label: 'Search', side: 'bottom' },
          { from: 95, to: 140, x: 0.68, y: 0.169, w: 0.13, h: 0.048, label: 'Sort', side: 'bottom', color: C.violet },
          { from: 190, to: 300, x: 0.44, y: 0.169, w: 0.19, h: 0.048, label: 'Status filters', side: 'bottom', color: C.amber },
        ]}
      >
        <Cursor keys={[{ f: 118, x: 1000, y: 520 }, { f: 143, x: 786, y: 212 }, { f: 149, x: 786, y: 212, click: true }, { f: 178, x: 900, y: 420 }]} />
      </AppWindow>
      <ChapterTag n="04" title="Projects" dur={dur} color={C.accent} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ 05 Analytics
export function AnalyticsScene({ dur }: { dur: number }) {
  return (
    <AbsoluteFill>
      <AppWindow
        enterFrom="left"
        shots={[
          { src: 'analytics', from: 0 },
          { src: 'analytics_7d', from: 212, fade: 10 },
        ]}
        cam={[
          { f: 0, cx: 0.5, cy: 0.5, z: 1 },
          { f: 40, cx: 0.5, cy: 0.5, z: 1 },
          { f: 85, cx: 0.45, cy: 0.5, z: 1.35 },
          { f: 165, cx: 0.45, cy: 0.5, z: 1.35 },
          { f: 195, cx: 0.5, cy: 0.5, z: 1 },
          { f: 330, cx: 0.5, cy: 0.5, z: 1 },
          { f: 370, cx: 0.45, cy: 0.38, z: 1.4 },
        ]}
        callouts={[
          { from: 90, to: 165, x: 0.45, y: 0.62, w: 0.68, h: 0.36, label: 'Interactive Recharts', side: 'top', color: C.violet },
          { from: 228, to: 330, x: 0.776, y: 0.115, w: 0.09, h: 0.04, label: 'Date range', side: 'bottom' },
          { from: 248, to: 330, x: 0.236, y: 0.157, w: 0.205, h: 0.036, label: 'Category', side: 'bottom', color: C.amber },
        ]}
      >
        <Cursor keys={[{ f: 180, x: 760, y: 500 }, { f: 205, x: 1149, y: 100 }, { f: 210, x: 1149, y: 100, click: true }, { f: 235, x: 330, y: 136 }, { f: 240, x: 330, y: 136, click: true }, { f: 270, x: 520, y: 330 }]} />
        <Chip from={215} to={320} text="Data changes with every filter" x="right" y={700} color={C.green} />
      </AppWindow>
      <ChapterTag n="05" title="Analytics" dur={dur} color={C.violet} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ 06 Workflows
const SIM = Array.from({ length: 9 }, (_, i) => ({ src: `workflow_sim_${i}`, from: 150 + i * 14, fade: 6 }));
export function WorkflowsScene({ dur }: { dur: number }) {
  const f = useCurrentFrame();
  const partA = interpolate(f, [175, 205], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {f < 210 && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: partA, transform: `scale(${0.9 + 0.1 * partA})` }}>
          <div style={{ position: 'absolute', top: 170, fontSize: 58, fontWeight: 700, color: C.fg, letterSpacing: -1.3 }}>
            Describe it. <span style={{ color: C.violet }}>Get a real workflow.</span>
          </div>
          <CommandBarMock
            mode="text"
            text="Create a workflow that validates incoming data and routes invalid records for review"
            typeFrom={22}
            typeDur={105}
            status={[{ f: 140, label: '✓ 7 nodes · 6 connections generated', color: C.green }]}
            width={1620}
          />
        </AbsoluteFill>
      )}
      <Sequence from={200} layout="none">
        <AppWindow
          shots={[{ src: 'workflow_editor', from: 0 }, ...SIM, { src: 'workflow_sim_done', from: 290, fade: 10 }, { src: 'workflow_inspector', from: 420, fade: 12 }]}
          cam={[
            { f: 0, cx: 0.5, cy: 0.5, z: 1 },
            { f: 15, cx: 0.5, cy: 0.5, z: 1 },
            { f: 50, cx: 0.53, cy: 0.53, z: 2.3 },
            { f: 285, cx: 0.53, cy: 0.53, z: 2.3 },
            { f: 320, cx: 0.8, cy: 0.58, z: 1.75 },
            { f: 400, cx: 0.8, cy: 0.58, z: 1.75 },
            { f: 430, cx: 0.5, cy: 0.5, z: 1 },
            { f: 450, cx: 0.5, cy: 0.5, z: 1 },
            { f: 485, cx: 0.68, cy: 0.45, z: 1.45 },
          ]}
          callouts={[
            { from: 55, to: 140, x: 0.372, y: 0.526, w: 0.055, h: 0.058, label: 'Trigger', side: 'top' },
            { from: 72, to: 140, x: 0.497, y: 0.526, w: 0.055, h: 0.058, label: 'Validation', side: 'top', color: C.violet },
            { from: 89, to: 140, x: 0.56, y: 0.526, w: 0.055, h: 0.058, label: 'true / false routing', side: 'bottom', color: C.amber },
            { from: 106, to: 140, x: 0.622, y: 0.476, w: 0.055, h: 0.058, label: 'Clean records', side: 'top', color: C.green },
            { from: 118, to: 140, x: 0.685, y: 0.576, w: 0.055, h: 0.058, label: 'Review queue', side: 'bottom', color: C.red },
            { from: 330, to: 400, x: 0.83, y: 0.6, w: 0.155, h: 0.33, label: 'Step-by-step results', side: 'left', color: C.green },
            { from: 490, to: 515, x: 0.83, y: 0.42, w: 0.16, h: 0.4, label: 'Configure any node', side: 'left', color: C.violet },
          ]}
        >
          <Chip from={145} to={278} text="Running local simulation…" icon={<Play size={22} color={C.accent} />} />
          <Chip from={285} to={320} text="100 records in · 2 outputs" icon={<CheckCircle2 size={22} color={C.green} />} color={C.green} />
        </AppWindow>
      </Sequence>
      <ChapterTag n="06" title="Workflow builder" dur={dur} color={C.violet} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ 07 Data Explorer
export function DataScene({ dur }: { dur: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const partA = interpolate(f, [100, 125], [1, 0], clamp);
  const drop = spring({ frame: f - 10, fps, config: { damping: 12, stiffness: 110 } });
  const parse = interpolate(f, [45, 95], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {f < 130 && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: partA }}>
          <div style={{ width: 900, height: 420, borderRadius: 32, border: `3px dashed ${parse > 0 ? C.accent : C.lineStrong}`, background: `${C.accent}08`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, position: 'relative' }}>
            <div style={{ transform: `translateY(${(1 - drop) * -420}px) rotate(${(1 - drop) * -14}deg)`, display: 'flex', alignItems: 'center', gap: 18, padding: '22px 30px', borderRadius: 20, background: C.surface2, border: `1.5px solid ${C.lineStrong}`, boxShadow: '0 30px 60px rgba(0,0,0,0.5)' }}>
              <FileUp size={46} color={C.amber} />
              <div>
                <div style={{ fontSize: 32, fontWeight: 700, color: C.fg }}>transactions.csv</div>
                <div style={{ fontSize: 20, color: C.muted, fontFamily: MONO }}>600 rows · 11 columns</div>
              </div>
            </div>
            <div style={{ width: 560, height: 12, borderRadius: 6, background: C.line, overflow: 'hidden' }}>
              <div style={{ width: `${parse * 100}%`, height: '100%', background: `linear-gradient(90deg, ${C.accent}, ${C.accentStrong})`, boxShadow: `0 0 20px ${C.accent}` }} />
            </div>
            <div style={{ fontSize: 26, color: parse >= 1 ? C.green : C.muted, fontWeight: 600 }}>{parse >= 1 ? '✓ Parsed locally' : 'Parsing in your browser…'}</div>
            <div style={{ position: 'absolute', bottom: -70, display: 'flex', alignItems: 'center', gap: 10, color: C.green, fontSize: 24, fontWeight: 600 }}>
              <Lock size={24} /> Never uploaded to a server
            </div>
          </div>
        </AbsoluteFill>
      )}
      <Sequence from={120} layout="none">
        <AppWindow
          shots={[
            { src: 'data_table', from: 0 },
            { src: 'data_quality', from: 130, fade: 12 },
            { src: 'data_risk', from: 260, fade: 12 },
            { src: 'data_risk_lower', from: 430, fade: 14 },
          ]}
          cam={[
            { f: 0, cx: 0.5, cy: 0.5, z: 1 },
            { f: 20, cx: 0.5, cy: 0.5, z: 1 },
            { f: 60, cx: 0.42, cy: 0.42, z: 1.35 },
            { f: 120, cx: 0.42, cy: 0.42, z: 1.35 },
            { f: 135, cx: 0.5, cy: 0.5, z: 1 },
            { f: 175, cx: 0.4, cy: 0.36, z: 1.5 },
            { f: 250, cx: 0.4, cy: 0.36, z: 1.5 },
            { f: 265, cx: 0.5, cy: 0.5, z: 1 },
            { f: 300, cx: 0.45, cy: 0.33, z: 1.5 },
            { f: 420, cx: 0.45, cy: 0.33, z: 1.5 },
            { f: 435, cx: 0.5, cy: 0.5, z: 1 },
            { f: 480, cx: 0.45, cy: 0.55, z: 1.3 },
          ]}
          callouts={[
            { from: 180, to: 250, x: 0.485, y: 0.26, w: 0.685, h: 0.115, label: 'Data-quality checks', side: 'bottom', color: C.amber },
            { from: 305, to: 420, x: 0.485, y: 0.305, w: 0.685, h: 0.105, label: 'Risk tiers', side: 'bottom', color: C.red },
          ]}
        >
          <Chip from={25} to={118} text="Search · sort · filter · paginate · export" y={760} />
          <ThresholdChips from={330} to={420} />
        </AppWindow>
      </Sequence>
      <ChapterTag n="07" title="Data Explorer & risk" dur={dur} color={C.amber} />
    </AbsoluteFill>
  );
}

function ThresholdChips({ from, to }: { from: number; to: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < from || f > to + 12) return null;
  const o = interpolate(f, [to, to + 12], [1, 0], clamp);
  const rows = [
    { t: 'High risk', v: '≥ 0.75', c: C.red },
    { t: 'Medium risk', v: '0.50 – 0.75', c: C.amber },
    { t: 'Lower risk', v: '< 0.50', c: C.green },
  ];
  return (
    <div style={{ position: 'absolute', right: 30, top: 590, display: 'flex', flexDirection: 'column', gap: 12, opacity: o, fontFamily: FONT }}>
      {rows.map((r, i) => {
        const s = spring({ frame: f - from - i * 9, fps, config: { damping: 13, stiffness: 170 } });
        return (
          <div key={r.t} style={{ transform: `translateX(${(1 - s) * 120}px)`, opacity: s, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 22px', borderRadius: 14, background: 'rgba(10,12,15,0.95)', border: `1.5px solid ${r.c}`, boxShadow: `0 0 26px ${r.c}44`, minWidth: 330 }}>
            <span style={{ width: 14, height: 14, borderRadius: 7, background: r.c, boxShadow: `0 0 12px ${r.c}` }} />
            <span style={{ fontSize: 24, fontWeight: 600, color: C.fg, flex: 1 }}>{r.t}</span>
            <span style={{ fontFamily: MONO, fontSize: 24, color: r.c }}>{r.v}</span>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ 08 Reports
export function ReportsScene({ dur }: { dur: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fly = spring({ frame: f - 235, fps, config: { damping: 14, stiffness: 80 } });
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <AppWindow
        enterFrom="right"
        shots={[{ src: 'reports', from: 0 }]}
        cam={[
          { f: 0, cx: 0.5, cy: 0.5, z: 1 },
          { f: 40, cx: 0.5, cy: 0.5, z: 1 },
          { f: 80, cx: 0.45, cy: 0.42, z: 1.35 },
          { f: 175, cx: 0.45, cy: 0.42, z: 1.35 },
          { f: 210, cx: 0.7, cy: 0.25, z: 1.9 },
          { f: 300, cx: 0.7, cy: 0.25, z: 1.9 },
          { f: 335, cx: 0.5, cy: 0.5, z: 1.03 },
        ]}
        callouts={[
          { from: 85, to: 172, x: 0.22, y: 0.31, w: 0.175, h: 0.27, label: '6 report types', side: 'bottom' },
          { from: 105, to: 172, x: 0.565, y: 0.4, w: 0.47, h: 0.25, label: 'Built from live data', side: 'bottom', color: C.violet },
          { from: 218, to: 300, x: 0.775, y: 0.182, w: 0.085, h: 0.036, label: 'Print / Save as PDF', side: 'bottom', color: C.green },
        ]}
      />
      {f > 230 && (
        <div style={{ position: 'absolute', left: 1180 + fly * 330, top: 300 - fly * 60, transform: `rotate(${fly * 8}deg) scale(${0.4 + fly * 0.6})`, opacity: interpolate(f, [230, 240, 320, 345], [0, 1, 1, 0], clamp) }}>
          <div style={{ width: 230, height: 300, borderRadius: 14, background: '#fff', boxShadow: '0 30px 60px rgba(0,0,0,0.6)', padding: 22, position: 'relative' }}>
            <FileText size={40} color="#14161a" />
            {[0.9, 0.75, 0.85, 0.6, 0.8, 0.5].map((w, i) => (
              <div key={i} style={{ height: 9, width: `${w * 100}%`, background: '#d7dbe0', borderRadius: 4, marginTop: 14 }} />
            ))}
            <div style={{ position: 'absolute', right: -18, bottom: 24, padding: '8px 16px', borderRadius: 10, background: C.red, color: '#fff', fontWeight: 800, fontSize: 24 }}>PDF</div>
          </div>
        </div>
      )}
      <ChapterTag n="08" title="Reports" dur={dur} color={C.pink} />
    </AbsoluteFill>
  );
}

export { WIN };
