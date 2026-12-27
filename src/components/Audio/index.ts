import { withMedia } from '@/components/withMedia';
import { prepareAudio } from '@/utils/audio';

import { BaseAudioView } from './BaseAudioView';
import { LazyAudioView } from './LazyAudioView';

export const BaseAudio = withMedia(BaseAudioView, prepareAudio);
export const LazyAudio = withMedia(LazyAudioView, prepareAudio);
