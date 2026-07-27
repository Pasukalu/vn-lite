import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * 打字机效果 hook：逐字显示文本。
 *
 * @param fullText 完整文本
 * @param speed    每字毫秒数
 *
 * 用法：
 *   const { displayedText, isTyping, skip, reset } = useTypewriter(text, 40);
 *   // 点击时若 isTyping 则 skip() 跳过，否则推进
 */
export function useTypewriter(fullText: string, speed: number = 40) {
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fullTextRef = useRef(fullText);

  // 文本变化时重新开始逐字
  useEffect(() => {
    fullTextRef.current = fullText;
    if (!fullText) {
      setDisplayedText('');
      setIsTyping(false);
      return;
    }

    setDisplayedText('');
    setIsTyping(true);
    let i = 0;

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      i++;
      setDisplayedText(fullText.slice(0, i));
      if (i >= fullText.length) {
        if (timerRef.current) clearInterval(timerRef.current);
        setIsTyping(false);
      }
    }, speed);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fullText, speed]);

  /** 立即显示全部文本 */
  const skip = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setDisplayedText(fullTextRef.current);
    setIsTyping(false);
  }, []);

  /** 重置（等下次文本变化时自动触发） */
  const reset = useCallback(() => {
    setDisplayedText('');
    setIsTyping(false);
  }, []);

  return { displayedText, isTyping, skip, reset };
}
