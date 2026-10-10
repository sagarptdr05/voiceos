import { Composition } from 'remotion';
import { VoiceOSDemo } from './Video';
import { FPS, TOTAL } from './timeline';

export const Root = () => (
  <Composition id="VoiceOSDemo" component={VoiceOSDemo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
);
