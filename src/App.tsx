import { useEffect } from 'react';
import { useSim } from './store';
import { ControlBar, Header } from './components/Controls';
import { CodeEditor } from './components/CodeEditor';
import { PipelineView } from './components/PipelineView';
import { Timeline } from './components/Timeline';
import { RegistersMemory, Details, HazardBar } from './components/Panels';

export default function App() {
  const { running, speed } = useSim();
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => useSim.getState().next(), 1000 / speed);
    return () => clearInterval(id);
  }, [running, speed]);
  return (
    <div className="h-screen grid gap-2 p-2 grid-cols-[320px_1fr_300px] grid-rows-[40px_44px_minmax(0,1.15fr)_minmax(0,1fr)_72px] min-w-0 overflow-hidden">
      <div className="col-span-3 min-h-0"><Header /></div>
      <div className="col-span-3 min-h-0"><ControlBar /></div>
      <div className="min-h-0 min-w-0"><CodeEditor /></div>
      <div className="col-span-2 min-h-0"><PipelineView /></div>
      <div className="min-h-0 min-w-0"><RegistersMemory /></div>
      <div className="min-h-0 min-w-0"><Timeline /></div>
      <div className="min-h-0 min-w-0"><Details /></div>
      <div className="col-span-3 min-h-0 min-w-0"><HazardBar /></div>
    </div>
  );
}
