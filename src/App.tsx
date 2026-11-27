import { Title } from '@solidjs/meta';
import { Loading } from 'solid-js';
import { GlassLoadingScreen } from './components/ui';
import { Router } from './router';
import './App.css';
import './styles/liquid-glass.css';

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <Title>PlayerLog</Title>
          <Loading fallback={<GlassLoadingScreen label="Loading library…" />}>
            {props.children}
          </Loading>
        </>
      )}
    </Router>
  );
}
