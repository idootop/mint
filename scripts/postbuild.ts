/**
 * 构建后置任务（在 next build 之后执行）。
 *
 * 新增任务：在任务自己的文件里导出 `xxxTask`（名字与执行函数写在一起），
 * 然后把它加进下面的列表。数组顺序就是执行顺序。
 */
import { collectMediaTask } from './tasks/collect-media';
import { junkCleanupTask } from './tasks/junk-cleanup';
import { manifestTask } from './tasks/manifest';
import { mediaCleanupTask } from './tasks/media-cleanup';
import { mediaTestTask } from './tasks/media-test';
import { runTasks } from './tasks/run-tasks';

runTasks('postbuild', [
  collectMediaTask, // 一次读取文本，收集引用、哈希及待清理路径
  mediaCleanupTask, // 媒体处理要在生成清单之前
  junkCleanupTask, // 垃圾文件要在生成清单之前
  manifestTask, // 清单记录的是最终产物
  mediaTestTask, // 用最终清单核对媒体引用、内容哈希和质量记录
]);
