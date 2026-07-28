/**
 * 加载画面 — Player 懒加载时的过渡动画
 * Ren'Py 风格：暗色背景 + 紫金色脉冲指示器
 */
export default function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-content">
        <div className="loading-orb">
          <div className="loading-orb-inner" />
        </div>
        <div className="loading-text">VN Lite</div>
        <div className="loading-bar">
          <div className="loading-bar-fill" />
        </div>
        <div className="loading-hint">Loading…</div>
      </div>
    </div>
  );
}
