import type { Metadata } from 'next';

import { getOGMetadata } from '../metadata';

export interface PageMetadata {
  /**
   * 页面绝对路径
   *
   * 比如： /posts/hello
   */
  path: string;
  title: string;
  description?: string;
  cover?: string;
  /**
   * 是否隐藏
   */
  hidden?: boolean;
  /**
   * 完整列表（all）排序：正数置前，负数置底（如 1、2、-1、-2）
   */
  index?: number;
  /**
   * 是否置顶（精选）
   */
  pinned?: boolean;
  /**
   * 精选列表（pinned）排序：仅 pinned 页面生效，正数置前，负数置底（如 1、2、-1、-2）
   */
  pinnedIndex?: number;
  createAt?: string;
  updateAt?: string;
}

interface SortedPages<T extends PageMetadata> {
  top: T[];
  middle: T[];
  bottom: T[];
}
export type PagesWithPinned<T extends PageMetadata> = {
  all: T[];
  pinned: T[];
};

const _getPages = <T extends PageMetadata>(
  pages: T[],
  options?: {
    buildMetadata?: (page: T) => T;
    sort?: (a: T, b: T) => number;
  },
): PagesWithPinned<T> => {
  const { sort, buildMetadata } = options ?? {};
  // 排序
  const sortedPages: { all: SortedPages<T>; pinned: SortedPages<T> } = {
    all: { top: [], middle: [], bottom: [] },
    pinned: { top: [], middle: [], bottom: [] },
  };
  for (let page of pages) {
    if (buildMetadata) {
      page = buildMetadata(page); // metadata 预处理
    }
    if (page.index) {
      if (page.index < 0) {
        sortedPages.all.bottom.push(page);
      } else {
        sortedPages.all.top.push(page);
      }
    } else {
      sortedPages.all.middle.push(page);
    }
    if (page.pinned) {
      if (page.pinnedIndex) {
        if (page.pinnedIndex < 0) {
          sortedPages.pinned.bottom.push(page);
        } else {
          sortedPages.pinned.top.push(page);
        }
      } else {
        sortedPages.pinned.middle.push(page);
      }
    }
  }
  if (sort) {
    sortedPages.all.middle = sortedPages.all.middle.sort(sort);
    sortedPages.pinned.middle = sortedPages.pinned.middle.sort(sort);
  }
  sortedPages.all.top = sortedPages.all.top.sort((a, b) => a.index! - b.index!);
  sortedPages.pinned.top = sortedPages.pinned.top.sort(
    (a, b) => a.pinnedIndex! - b.pinnedIndex!,
  );
  sortedPages.all.bottom = sortedPages.all.bottom.sort(
    (a, b) => b.index! - a.index!,
  );
  sortedPages.pinned.bottom = sortedPages.pinned.bottom.sort(
    (a, b) => b.pinnedIndex! - a.pinnedIndex!,
  );

  return {
    all: [
      ...sortedPages.all.top,
      ...sortedPages.all.middle,
      ...sortedPages.all.bottom,
    ],
    pinned: [
      ...sortedPages.pinned.top,
      ...sortedPages.pinned.middle,
      ...sortedPages.pinned.bottom,
    ],
  };
};

// 进程内缓存：同一构建进程中复用各分类的页面列表，避免重复计算
const kPagesCache = new Map<string, PagesWithPinned<any>>();

export const getPages = async <T extends PageMetadata>(
  category: string,
  pages: T[],
  options?: {
    buildMetadata?: (page: T) => T;
    sort?: (a: T, b: T) => number;
  },
): Promise<PagesWithPinned<T>> => {
  if (!kPagesCache.has(category)) {
    kPagesCache.set(category, _getPages(pages, options));
  }
  return kPagesCache.get(category)!;
};

export interface PageContext<T extends PageMetadata> {
  previous?: T;
  next?: T;
}

export const getPage = <T extends PageMetadata>(pages: T[], path: string) => {
  return pages.find((e) => e.path === path);
};

export const getPageContext = <T extends PageMetadata>(
  pages: T[],
  path: string,
): PageContext<T> => {
  const ctxPages = pages.filter((e) => !e.hidden);
  const ctxIdx = ctxPages.findIndex((e) => e.path === path);
  return {
    previous: ctxPages[ctxIdx - 1],
    next: ctxIdx < 0 ? undefined : ctxPages[ctxIdx + 1],
  };
};

export async function generatePageMetadata<T extends PageMetadata>(
  pages: T[],
  path: string,
): Promise<T & Metadata> {
  const metadata = getPage<T>(pages, path);
  return {
    ...metadata!,
    ...(await getOGMetadata({
      path,
      title: metadata!.title,
      description: metadata!.description,
      image: metadata!.cover,
    })),
  };
}
