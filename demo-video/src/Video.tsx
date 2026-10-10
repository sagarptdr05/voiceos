import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile } from 'remotion';
import { Background } from './components/Background';
import { Captions } from './components/Captions';
import { SceneShell, Wipe } from './components/SceneShell';
import { ChapterTag } from './components/ChapterTag';
import { Intro } from './scenes/Intro';
import { Concept } from './scenes/Concept';
import { HowItWorks } from './scenes/HowItWorks';
import { Recap } from './scenes/Recap';
import { Outro } from './scenes/Outro';
import { AnalyticsScene, Dashboard, DataScene, ProjectsScene, ReportsScene, VoiceScene, WorkflowsScene } from './scenes/Screens';
import { FPS, SCENES, TOTAL, sceneStart } from './timeline';
import { C } from './theme';

const WIPE_COLORS = [C.accent, C.violet, C.blue, C.amber, C.accent, C.violet, C.violet, C.amber, C.pink, C.accent, C.accent];

function render(id: string, dur: number): ReactNode {
  switch (id) {
    case 'intro':
      return <Intro />;
    case 'concept':
      return <Concept />;
    case 'dashboard':
      return <Dashboard dur={dur} />;
    case 'voice':
      return <VoiceScene dur={dur} />;
    case 'how':
      return (
        <>
          <HowItWorks />
          <ChapterTag n="03" title="Under the hood" dur={dur} color={C.violet} />
        </>
      );
    case 'projects':
      return <ProjectsScene dur={dur} />;
    case 'analytics':
      return <AnalyticsScene dur={dur} />;
    case 'workflows':
      return <WorkflowsScene dur={dur} />;
    case 'data':
      return <DataScene dur={dur} />;
    case 'reports':
      return <ReportsScene dur={dur} />;
    case 'recap':
      return (
        <>
          <Recap />
          <ChapterTag n="09" title="Private · responsive" dur={dur} color={C.green} />
        </>
      );
    case 'outro':
      return <Outro />;
    default:
      return null;
  }
}

/** Music volume: full between narration, ducked under the voiceover, faded at the ends. */
function musicVolume(f: number) {
  let duck = 0;
  for (const s of SCENES) {
    const a = s.from + s.voAt;
    const b = a + s.voDur * FPS;
    duck = Math.max(duck, interpolate(f, [a - 10, a, b, b + 14], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  }
  const base = 0.55 - duck * 0.37;
  const fade = interpolate(f, [0, 30, TOTAL - 60, TOTAL], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return base * fade;
}

const SFX: { f: number; src: string; vol: number }[] = [
  { f: 8, src: 'chime', vol: 0.45 },
  { f: sceneStart('voice') + 160, src: 'click', vol: 0.6 },
  { f: sceneStart('voice') + 166, src: 'pop', vol: 0.35 },
  { f: sceneStart('voice') + 196, src: 'pop', vol: 0.4 },
  { f: sceneStart('voice') + 250 + 60, src: 'click', vol: 0.6 },
  { f: sceneStart('how') + 20, src: 'pop', vol: 0.3 },
  { f: sceneStart('how') + 70, src: 'pop', vol: 0.3 },
  { f: sceneStart('how') + 150, src: 'pop', vol: 0.3 },
  { f: sceneStart('how') + 265, src: 'pop', vol: 0.3 },
  { f: sceneStart('how') + 320, src: 'pop', vol: 0.3 },
  { f: sceneStart('projects') + 149, src: 'click', vol: 0.6 },
  { f: sceneStart('analytics') + 210, src: 'click', vol: 0.6 },
  { f: sceneStart('analytics') + 240, src: 'click', vol: 0.6 },
  { f: sceneStart('workflows') + 140, src: 'pop', vol: 0.4 },
  { f: sceneStart('workflows') + 200 + 85, src: 'riser', vol: 0.3 },
  { f: sceneStart('workflows') + 200 + 285, src: 'chime', vol: 0.3 },
  { f: sceneStart('data') + 18, src: 'pop', vol: 0.4 },
  { f: sceneStart('reports') + 232, src: 'click', vol: 0.5 },
  { f: sceneStart('outro') + 10, src: 'chime', vol: 0.45 },
];

export function VoiceOSDemo() {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Background />
      {SCENES.map((s) => (
        <Sequence key={s.id} from={s.from} durationInFrames={s.dur} name={s.id}>
          <SceneShell dur={s.dur} exit={s.id !== 'intro' && s.id !== 'outro'}>
            {render(s.id, s.dur)}
          </SceneShell>
        </Sequence>
      ))}
      {SCENES.slice(1).map((s, i) => (
        <Sequence key={`w-${s.id}`} from={s.from - 9} durationInFrames={18} name={`wipe-${s.id}`}>
          <Wipe color={WIPE_COLORS[i % WIPE_COLORS.length]} />
        </Sequence>
      ))}
      <Captions />

      {/* ---------------- audio ---------------- */}
      <Audio src={staticFile('audio/music.wav')} volume={musicVolume} />
      {SCENES.map((s) => (
        <Sequence key={`vo-${s.id}`} from={s.from + s.voAt} durationInFrames={Math.ceil(s.voDur * FPS) + 6} name={`vo-${s.id}`}>
          <Audio src={staticFile(`vo/vo_${s.vo}.wav`)} volume={1} />
        </Sequence>
      ))}
      {SCENES.slice(1).map((s) => (
        <Sequence key={`wh-${s.id}`} from={s.from - 14} durationInFrames={30}>
          <Audio src={staticFile('audio/whoosh.wav')} volume={0.32} />
        </Sequence>
      ))}
      {SFX.map((x, i) => (
        <Sequence key={`sfx-${i}`} from={x.f} durationInFrames={75}>
          <Audio src={staticFile(`audio/${x.src}.wav`)} volume={x.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
