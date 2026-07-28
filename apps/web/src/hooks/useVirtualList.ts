/**
 * useVirtualList.ts — 简易虚拟列表 hook
 *
 * 只渲染可见区域的列表项，大幅减少 DOM 节点数量。
 * 适用于长历史记录、大量 CG 等场景。
 */
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';

interface VirtualListOptions {
  /** 每项高度（px），需固定 */
  itemHeight: number;
  /** 可视区域额外渲染的缓冲项数 */
  overscan?: number;
}

interface VirtualListResult<T> {
  /** 可见列表项（含索引和原始数据） */
  visibleItems: { index: number; data: T }[];
  /** 容器 ref 回调 */
  containerRef: (el: HTMLElement | null) => void;
  /** 内容总高度（用于撑开滚动区域） */
  totalHeight: number;
  /** 滚动容器的 onScroll 处理 */
  onScroll: (e: React.UIEvent<HTMLElement>) => void;
  /** 滚动到指定索引 */
  scrollToIndex: (index: number) => void;
}

export function useVirtualList<T>(
  items: T[],
  options: VirtualListOptions,
): VirtualListResult<T> {
  const { itemHeight, overscan = 5 } = options;
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const containerElRef = useRef<HTMLElement | null>(null);

  // 测量容器高度
  useEffect(() => {
    const el = containerElRef.current;
    if (!el) return;
    setContainerHeight(el.clientHeight);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const onScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const containerRef = useCallback((el: HTMLElement | null) => {
    containerElRef.current = el;
    if (el) setContainerHeight(el.clientHeight);
  }, []);

  const { startIndex, endIndex, totalHeight } = useMemo(() => {
    const total = items.length * itemHeight;
    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const end = Math.min(
      items.length,
      Math.floor(scrollTop / itemHeight) + visibleCount + overscan,
    );
    return { startIndex: start, endIndex: end, totalHeight: total };
  }, [items.length, itemHeight, scrollTop, containerHeight, overscan]);

  const visibleItems = useMemo(() => {
    const result: { index: number; data: T }[] = [];
    for (let i = startIndex; i < endIndex; i++) {
      result.push({ index: i, data: items[i] });
    }
    return result;
  }, [items, startIndex, endIndex]);

  const scrollToIndex = useCallback((index: number) => {
    const el = containerElRef.current;
    if (!el) return;
    el.scrollTo({ top: index * itemHeight, behavior: 'smooth' });
  }, [itemHeight]);

  return { visibleItems, containerRef, totalHeight, onScroll, scrollToIndex };
}
