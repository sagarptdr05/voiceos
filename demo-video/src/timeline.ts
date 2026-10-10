export const FPS = 30;

export interface SceneDef {
  id: string;
  dur: number; // frames
  vo: string; // voiceover file id
  voAt: number; // frame offset of narration within the scene
  voDur: number; // seconds (measured from the generated wav)
  text: string;
}

const defs: SceneDef[] = [
  { id: 'intro', dur: 330, vo: '01', voAt: 75, voDur: 4.61, text: 'Meet VOICEOS. An AI command center, where your voice runs the workspace.' },
  { id: 'concept', dur: 390, vo: '02', voAt: 20, voDur: 8.11, text: 'Projects, workflows, data, and reports usually live in separate tools. VOICEOS brings them together, behind one command bar.' },
  { id: 'dashboard', dur: 510, vo: '03', voAt: 30, voDur: 7.93, text: 'This is the Command Center. Live metrics, activity trends, and smart insights, all calculated from your real workspace data.' },
  { id: 'voice', dur: 510, vo: '04', voAt: 20, voDur: 7.85, text: "Just speak, or type. Say: create a project called Nexus. It's created instantly, and every screen updates at once." },
  { id: 'how', dur: 570, vo: '05', voAt: 20, voDur: 11.8, text: "Here's how it works. The browser turns your speech into text. A local rules engine detects the intent and the details. Then VOICEOS performs a real action, with no API keys and no cloud AI." },
  { id: 'projects', dur: 360, vo: '06', voAt: 25, voDur: 5.44, text: 'Manage every project with search, filters, sorting, and one click status changes.' },
  { id: 'analytics', dur: 420, vo: '07', voAt: 25, voDur: 6.74, text: 'Analytics turns activity into interactive charts. Switch the date range or category, and the data really changes.' },
  { id: 'workflows', dur: 720, vo: '08', voAt: 20, voDur: 12.66, text: 'Now, describe a workflow in plain English. VOICEOS builds a real node graph, with a trigger, validation, conditional routing, and outputs. Run a safe local simulation, and watch every step light up.' },
  { id: 'data', dur: 660, vo: '09', voAt: 25, voDur: 11.14, text: "Drop in any CSV file. It's analyzed right in your browser. Data quality, column profiles, and risk scoring, with clear thresholds for high, medium, and lower risk." },
  { id: 'reports', dur: 360, vo: '10', voAt: 25, voDur: 4.66, text: 'Generate reports from live data, preview them, and print or save them as a PDF.' },
  { id: 'recap', dur: 360, vo: '11', voAt: 25, voDur: 5.87, text: 'Private by design. Everything stays in your browser. Fully responsive, from desktop to phone.' },
  { id: 'outro', dur: 210, vo: '12', voAt: 30, voDur: 3.6, text: 'VOICEOS. Your workspace. Your voice. Your command.' },
];

export const SCENES = defs.reduce<(SceneDef & { from: number })[]>((acc, d) => {
  const from = acc.length ? acc[acc.length - 1].from + acc[acc.length - 1].dur : 0;
  acc.push({ ...d, from });
  return acc;
}, []);

export const TOTAL = SCENES[SCENES.length - 1].from + SCENES[SCENES.length - 1].dur; // 5400 = 3:00

export const sceneStart = (id: string) => SCENES.find((s) => s.id === id)!.from;
