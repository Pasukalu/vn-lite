import React from 'react';
import ReactDOM from 'react-dom/client';
import Editor from './Editor';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingScreen from './components/LoadingScreen';
import { readSharedScript } from './publish';
import './main.css';
import './styles/editor.css';
import './styles/player.css';
import './styles/panels.css';
import './styles/effects.css';
import './styles/responsive.css';

// 懒加载播放器组件，减少编辑器初始包体积
const Player = React.lazy(() => import('./Player'));

/**
 * Hash 路由：
 * - #/p/<base64>  → 播放器（分享链接）
 * - 其他 / 默认    → 编辑器
 */
function getRoute(): { view: 'editor' | 'player'; script?: string } {
  const shared = readSharedScript();
  if (shared !== null) return { view: 'player', script: shared };
  return { view: 'editor' };
}

function Router() {
  const [route, setRoute] = React.useState(getRoute());

  React.useEffect(() => {
    const onHashChange = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (route.view === 'player') {
    return (
      <ErrorBoundary>
        <React.Suspense fallback={<LoadingScreen />}>
          <Player script={route.script} />
        </React.Suspense>
      </ErrorBoundary>
    );
  }
  return (
    <ErrorBoundary>
      <Editor />
    </ErrorBoundary>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>
);
