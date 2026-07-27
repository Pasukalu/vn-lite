/**
 * 主菜单 / 标题画面
 * Ren'Py 风格的开始界面：开始游戏、读取存档、额外内容、设置
 */
interface MainMenuProps {
  title: string;
  hasSave: boolean;
  hasExtras: boolean;
  onStart: () => void;
  onLoad: () => void;
  onExtras: () => void;
  onSettings: () => void;
}

export default function MainMenu({ title, hasSave, hasExtras, onStart, onLoad, onExtras, onSettings }: MainMenuProps) {
  return (
    <div className="main-menu">
      <div className="main-menu-content">
        <h1 className="main-menu-title">{title}</h1>
        <p className="main-menu-subtitle">VN Lite · 视觉小说引擎</p>
        <div className="main-menu-buttons">
          <button className="main-menu-btn primary" onClick={onStart}>
            开始游戏
          </button>
          <button className="main-menu-btn" onClick={onLoad} disabled={!hasSave}>
            读取存档
          </button>
          <button className="main-menu-btn" onClick={onExtras} disabled={!hasExtras}>
            额外内容
          </button>
          <button className="main-menu-btn" onClick={onSettings}>
            设置
          </button>
        </div>
      </div>
      <div className="main-menu-footer">VN Lite v0.3 · Powered by @vn-lite/runtime</div>
    </div>
  );
}
