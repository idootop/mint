import { withMedia } from '@/components/withMedia';
import { prepareVideo } from '@/utils/video';

import { AutoPlayVideoView } from './AutoPlayVideoView';
import { BaseVideoView } from './BaseVideoView';
import { LazyVideoView } from './LazyVideoView';

export const BaseVideo = withMedia(BaseVideoView, prepareVideo);
export const LazyVideo = withMedia(LazyVideoView, prepareVideo);
export const AutoPlayVideo = withMedia(AutoPlayVideoView, prepareVideo);
