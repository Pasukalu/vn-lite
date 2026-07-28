import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** 错误时的自定义回退 UI */
  fallback?: (error: Error, reset: () => void) => React.ReactNode;
  /** 错误回调（用于日志上报） */
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * 全局错误边界 — 捕获子组件渲染异常，防止白屏。
 *
 * 用法：
 * ```tsx
 * <ErrorBoundary fallback={(err, reset) => <MyErrorUI error={err} onRetry={reset} />}>
 *   <Player />
 * </ErrorBoundary>
 * ```
 */
export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // 开发环境输出到控制台
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, errorInfo);
    }
    // 回调外部日志
    this.props.onError?.(error, errorInfo);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    if (this.props.fallback) {
      return this.props.fallback(error, this.reset);
    }

    return <DefaultErrorFallback error={error} onRetry={this.reset} />;
  }
}

/**
 * 默认错误回退 UI — Ren'Py 风格暗色界面
 */
function DefaultErrorFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const isPlayer = window.location.hash.startsWith('#/p/');

  return (
    <div className="error-boundary">
      <div className="error-boundary-content">
        <div className="error-boundary-icon">⚠</div>
        <h2 className="error-boundary-title">出现意外错误</h2>
        <p className="error-boundary-desc">
          引擎遇到了一个未预期的错误。你可以尝试重试，或返回编辑器修改脚本。
        </p>
        <details className="error-boundary-details">
          <summary>错误详情</summary>
          <pre className="error-boundary-stack">{`${error.message}\n\n${error.stack ?? ''}`}</pre>
        </details>
        <div className="error-boundary-actions">
          <button className="error-boundary-btn primary" onClick={onRetry}>
            重试
          </button>
          {isPlayer && (
            <a
              className="error-boundary-btn secondary"
              href="#/"
              onClick={(e) => { e.preventDefault(); window.location.hash = ''; window.location.reload(); }}
            >
              返回编辑器
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
