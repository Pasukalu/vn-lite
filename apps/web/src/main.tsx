import React from 'react';
import ReactDOM from 'react-dom/client';
import Editor from './Editor';
import Player from './Player';
import { readSharedScript } from './publish';
import './main.css';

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

  if (route.view === 'player') return <Player script={route.script} />;
  return <Editor />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>
);
