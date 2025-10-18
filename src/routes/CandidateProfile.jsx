
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

export default function CandidateProfile() {
  const { id } = useParams();
  const [c, setC] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [note, setNote] = useState('');
  const [mentions] = useState(['@Alice', '@Bob', '@Charlie', '@Recruiter', '@HiringManager']);

  useEffect(()=>{
    (async ()=>{
      const list = await fetch(`/candidates?search=${id}`).then(r=>r.json());
      const found = list.data.find(x=> x.id === id) || list.data[0];
      setC(found);
      const events = await fetch(`/candidates/${id}/timeline`).then(r=>r.json());
      setTimeline(events.data);
    })();
  }, [id]);

  function addNote() {
    if (!note.trim()) return;
    setTimeline(t => [...t, { ts: Date.now(), status: c.stage, note }]);
    setNote('');
  }

  const showSuggestions = note.includes('@');
  const needle = note.split('@').pop().toLowerCase();
  const suggestions = showSuggestions ? mentions.filter(m => m.toLowerCase().includes(needle)).slice(0,5) : [];

  if (!c) return <div className="card">Loading...</div>;

  return (
    <div className="card">
      <h3>{c.name} <span className="status">{c.stage}</span></h3>
      <div className="hint">{c.email}</div>
      <h4>Timeline</h4>
      <div className="timeline">
        {timeline.map((e,i)=>(
          <div key={i} className="item">
            <div style={{fontWeight:600}}>{new Date(e.ts).toLocaleString()}</div>
            <div className="hint">{e.status}</div>
            {e.note && <div>{e.note}</div>}
          </div>
        ))}
      </div>

      <div style={{marginTop:12}}>
        <label>Add note with @mentions</label>
        <textarea className="input" rows={3} placeholder="e.g., Great call with @Alice" value={note} onChange={e=>setNote(e.target.value)} />
        {suggestions.length>0 && (
          <div className="card" style={{marginTop:6}}>
            <div className="hint">Suggestions</div>
            <div className="chips">{suggestions.map(s=> <span key={s} className="chip">{s}</span>)}</div>
          </div>
        )}
        <div style={{marginTop:6, display:'flex', justifyContent:'flex-end'}}>
          <button className="btn" onClick={addNote}>Attach note</button>
        </div>
      </div>
    </div>
  );
}
