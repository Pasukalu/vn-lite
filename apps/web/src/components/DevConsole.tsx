import type { Engine } from '@vn-lite/runtime';

interface DevConsoleProps {
  engine: Engine;
  steps: number;
  historyLength: number;
  onClose: () => void;
}

export default function DevConsole({ engine, steps, historyLength, onClose }: DevConsoleProps) {
  return (
    <div className="dev-console">
      <div className="dev-console-header">
        <span>开发者控制台 (Shift+D 切换)</span>
        <button className="dev-console-close" onClick={onClose}>✕</button>
      </div>
      <div className="dev-console-body">
        <div className="dev-section-label">变量</div>
        {Object.entries(engine.getVars()).filter(([k]) => !k.startsWith('__inv_')).map(([k, v]) => (
          <div key={k} className="dev-var-row">
            <span className="dev-var-name">{k}</span>
            <span className="dev-var-value">{JSON.stringify(v)}</span>
          </div>
        ))}
        <div className="dev-section-label">持久化变量</div>
        {Object.entries(engine.getPersistent()).map(([k, v]) => (
          <div key={k} className="dev-var-row">
            <span className="dev-var-name">persistent.{k}</span>
            <span className="dev-var-value">{JSON.stringify(v)}</span>
          </div>
        ))}
        {Object.keys(engine.getInventory()).length > 0 && (
          <>
            <div className="dev-section-label">物品栏</div>
            {Object.entries(engine.getInventory()).map(([k, v]) => (
              <div key={k} className="dev-var-row">
                <span className="dev-var-name">{k}</span>
                <span className="dev-var-value">×{v}</span>
              </div>
            ))}
          </>
        )}
        <div className="dev-section-label">状态</div>
        <div className="dev-var-row">
          <span className="dev-var-name">steps</span>
          <span className="dev-var-value">{steps}</span>
        </div>
        <div className="dev-var-row">
          <span className="dev-var-name">history</span>
          <span className="dev-var-value">{historyLength} 条</span>
        </div>
      </div>
    </div>
  );
}
