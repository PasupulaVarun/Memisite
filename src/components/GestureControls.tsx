import { effectRegistry } from '../../effectRegistry';
import type { GestureId, GestureMapping, GestureStatus } from '../../gestureEngine';

interface Props {
  enabled:boolean; onEnabledChange:(value:boolean)=>void;
  mappings:GestureMapping[]; onMappingChange:(gesture:GestureId,patch:Partial<GestureMapping>)=>void;
  statuses:GestureStatus[]; trackingLost:boolean; trackingReady:boolean;
  onManualActivate:(effectId:string)=>void;
}
const gestureNames:Record<GestureId,string>={'thumbs-up':'Thumbs up','raised-hand':'Raised hand'};
const phaseCopy:Record<GestureStatus['phase'],string>={searching:'Waiting for gesture',stabilizing:'Checking stability…',detected:'Detected · fired once',cooldown:'Gesture held / cooldown', 'tracking-lost':'Tracking lost'};
export function GestureControls({enabled,onEnabledChange,mappings,onMappingChange,statuses,trackingLost,trackingReady,onManualActivate}:Props){
  return <section className="gesture-controls" aria-labelledby="gesture-controls-title">
    <div className="gesture-controls__heading">
      <div><h2 id="gesture-controls-title">Gesture triggers</h2><p>Optional hand shortcuts run independently of effect rules.</p></div>
      <label className="switch-label"><input type="checkbox" checked={enabled} onChange={(e)=>onEnabledChange(e.target.checked)}/><span>{enabled?'Enabled':'Disabled'}</span></label>
    </div>
    <p className="gesture-controls__note">Hold a gesture steady to activate it once. Release it to trigger again. Tune sensitivity and timing in Gesture Lab.</p>
    {!trackingReady && enabled && <p className="gesture-controls__tracking">Start the camera to load hand tracking.</p>}
    {enabled && trackingReady && trackingLost && <p className="gesture-controls__tracking" role="status">Hand tracking lost. Show your hand to resume.</p>}
    <div className="gesture-controls__list">
      {mappings.map((mapping)=>{
        const status=statuses.find((item)=>item.gesture===mapping.gesture);
        return <article className="gesture-rule" key={mapping.gesture}>
          <div className="gesture-rule__top">
            <strong>{gestureNames[mapping.gesture]}</strong>
            <label className="switch-label switch-label--small"><input type="checkbox" checked={mapping.enabled} onChange={(e)=>onMappingChange(mapping.gesture,{enabled:e.target.checked})}/><span>{mapping.enabled?'On':'Off'}</span></label>
          </div>
          <label className="gesture-rule__label">Activate effect</label>
          <select value={mapping.effectId} onChange={(e)=>onMappingChange(mapping.gesture,{effectId:e.target.value})} disabled={!mapping.enabled}>
            {effectRegistry.map((effect)=><option key={effect.id} value={effect.id}>{effect.name}</option>)}
          </select>
          <div className="gesture-rule__status" role="status">
            <span>{status?.phase ? phaseCopy[status.phase] : enabled?'Waiting for tracking':'Automation off'}</span>
            <strong>{status ? `${Math.round(status.confidence*100)}%` : '—'}</strong>
          </div>
          <button className="btn btn--secondary gesture-rule__manual" onClick={()=>onManualActivate(mapping.effectId)}>Activate manually</button>
        </article>;
      })}
    </div>
  </section>;
}
