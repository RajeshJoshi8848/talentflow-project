
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { v4 as uuid } from 'uuid';

const TYPES = [
  { value:'short', label:'Short text' },
  { value:'long', label:'Long text' },
  { value:'single', label:'Single-choice' },
  { value:'multi', label:'Multi-choice' },
  { value:'number', label:'Numeric (range)' },
  { value:'file', label:'File upload (stub)' }
];

function QuestionEditor({ q, onChange, onRemove, idx }) {
  return (
    <div className="card" style={{marginBottom:8}}>
      <div style={{display:'grid', gap:6}}>
        <div style={{display:'flex', gap:8}}>
          <input className="input" placeholder={`Q${idx+1} label`} value={q.label} onChange={e=>onChange({...q, label: e.target.value})} />
          <select value={q.type} onChange={e=>onChange({...q, type:e.target.value})}>
            {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div style={{display:'flex', gap:8}}>
          <label className="pill"><input type="checkbox" checked={q.required||false} onChange={e=>onChange({...q, required: e.target.checked})}/> Required</label>
          {q.type==='number' && <>
            <input className="input" style={{maxWidth:120}} placeholder="min" value={q.min??''} onChange={e=>onChange({...q, min: e.target.value?Number(e.target.value):undefined})} />
            <input className="input" style={{maxWidth:120}} placeholder="max" value={q.max??''} onChange={e=>onChange({...q, max: e.target.value?Number(e.target.value):undefined})} />
          </>}
        </div>
        {['single','multi'].includes(q.type) && (
          <input className="input" placeholder="options (comma-separated)" value={(q.options||[]).join(',')} onChange={e=>onChange({...q, options: e.target.value.split(',').map(x=>x.trim()).filter(Boolean)})} />
        )}
        <div>
          <span className="hint">Condition (optional): show if Q# equals value</span>
          <div style={{display:'flex', gap:8}}>
            <input className="input" style={{maxWidth:80}} placeholder="Q#" value={q.showIf?.questionIndex ?? ''} onChange={e=>onChange({...q, showIf: {...(q.showIf||{}), questionIndex: e.target.value?Number(e.target.value):undefined }})} />
            <input className="input" style={{maxWidth:200}} placeholder="equals..." value={q.showIf?.eq ?? ''} onChange={e=>onChange({...q, showIf: {...(q.showIf||{}), eq: e.target.value }})} />
          </div>
        </div>
        <div style={{display:'flex', justifyContent:'flex-end'}}>
          <button className="btn secondary" onClick={onRemove}>Remove</button>
        </div>
      </div>
    </div>
  );
}

function SectionEditor({ s, onChange, onRemove }) {
  function addQ() {
    const q = { id: uuid(), type:'short', label:'', required:false };
    onChange({ ...s, questions: [...(s.questions||[]), q] });
  }
  function updateQ(i, next) {
    const arr = [...(s.questions||[])];
    arr[i] = next;
    onChange({ ...s, questions: arr });
  }
  function removeQ(i) {
    const arr = [...(s.questions||[])];
    arr.splice(i,1);
    onChange({ ...s, questions: arr });
  }
  return (
    <div className="card" style={{marginBottom:12}}>
      <input className="input" placeholder="Section title" value={s.title} onChange={e=>onChange({ ...s, title:e.target.value })} />
      <div style={{marginTop:8}}>
        {(s.questions||[]).map((q,i)=> (
          <QuestionEditor key={q.id} q={q} idx={i} onChange={(next)=>updateQ(i, next)} onRemove={()=>removeQ(i)} />
        ))}
        <button className="btn" onClick={addQ}>Add question</button>
      </div>
      <div style={{display:'flex', justifyContent:'flex-end', marginTop:8}}>
        <button className="btn secondary" onClick={onRemove}>Remove section</button>
      </div>
    </div>
  );
}

function PreviewForm({ schema, onSubmit }) {
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});

  function visible(q) {
    if (!q.showIf || q.showIf.questionIndex===undefined) return true;
    const key = `q-${q.showIf.questionIndex}`;
    const val = values[key];
    return (val ?? '') === q.showIf.eq;
  }

  function setVal(k, v) { setValues(s=> ({...s, [k]: v})); }

  function validate() {
    const errs = {};
    schema.sections?.forEach((sec)=>{
      sec.questions?.forEach((q,qi)=>{
        const key = `q-${qi}`;
        if (!visible(q)) return;
        const val = values[key];
        if (q.required && (val===undefined || val===null || val==='' || (Array.isArray(val)&&val.length===0))) {
          errs[key] = 'Required';
        }
        if (q.type==='number') {
          if (val!==undefined && val!=='') {
            const num = Number(val);
            if (Number.isNaN(num)) errs[key] = 'Must be a number';
            if (q.min!==undefined && num<q.min) errs[key] = `Min ${q.min}`;
            if (q.max!==undefined && num>q.max) errs[key] = `Max ${q.max}`;
          }
        }
      });
    });
    setErrors(errs);
    return Object.keys(errs).length===0;
  }

  function submit() {
    if (!validate()) return;
    onSubmit(values);
  }

  if (!schema?.sections?.length) return <div className="hint">Nothing to preview yet.</div>;

  return (
    <div>
      {schema.sections.map((sec,si)=>(
        <div key={si} className="card" style={{marginBottom:8}}>
          <h4>{sec.title}</h4>
          {(sec.questions||[]).map((q,qi)=>{
            const key = `q-${qi}`;
            if (!visible(q)) return null;
            return (
              <div key={key} style={{marginTop:6}}>
                <label style={{fontWeight:600}}>{q.label} {q.required && <span className="hint">(required)</span>}</label>
                {q.type==='short' && <input className="input" value={values[key]||''} onChange={e=>setVal(key, e.target.value)} />}
                {q.type==='long' && <textarea className="input" rows={3} value={values[key]||''} onChange={e=>setVal(key, e.target.value)} />}
                {q.type==='single' && (
                  <select className="input" value={values[key]||''} onChange={e=>setVal(key, e.target.value)}>
                    <option value="">Select</option>
                    {(q.options||[]).map(o=> <option key={o} value={o}>{o}</option>)}
                  </select>
                )}
                {q.type==='multi' && (
                  <div className="chips">
                    {(q.options||[]).map(o=> (
                      <label key={o} className="pill">
                        <input type="checkbox" checked={(values[key]||[]).includes(o)} onChange={e=>{
                          const cur = new Set(values[key]||[]);
                          if (e.target.checked) cur.add(o); else cur.delete(o);
                          setVal(key, Array.from(cur));
                        }} /> {o}
                      </label>
                    ))}
                  </div>
                )}
                {q.type==='number' && <input className="input" type="number" value={values[key]||''} onChange={e=>setVal(key, e.target.value)} />}
                {q.type==='file' && <input className="input" type="file" onChange={()=> setVal(key, 'file-placeholder')} />}
                {errors[key] && <div className="error">{errors[key]}</div>}
              </div>
            );
          })}
        </div>
      ))}
      <div style={{display:'flex', justifyContent:'flex-end'}}>
        <button className="btn" onClick={submit}>Submit assessment</button>
      </div>
    </div>
  );
}

export default function Assessments() {
  const params = useParams();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState(params.jobId || '');
  const [schema, setSchema] = useState({ title:'Assessment', sections: [] });
  const [notice, setNotice] = useState('');

  useEffect(()=>{
    (async ()=>{
      const res = await fetch('/jobs?page=1&pageSize=100');
      const data = await res.json();
      setJobs(data.data);
      if (!jobId && data.data.length) setJobId(data.data[0].id);
    })();
  },[]);

  useEffect(()=>{
    if (!jobId) return;
    navigate(`/assessments/${jobId}`);
    (async ()=>{
      const res = await fetch(`/assessments/${jobId}`);
      const data = await res.json();
      setSchema(data.data.schema || { title:'Assessment', sections: [] });
    })();
  }, [jobId]);

  function addSection() {
    setSchema(s => ({ ...s, sections: [...(s.sections||[]), { id: uuid(), title:'', questions: [] }] }));
  }
  function updateSection(i, next) {
    const arr = [...(schema.sections||[])];
    arr[i] = next;
    setSchema({ ...schema, sections: arr });
  }
  function removeSection(i) {
    const arr = [...(schema.sections||[])];
    arr.splice(i,1);
    setSchema({ ...schema, sections: arr });
  }

  async function save() {
    const res = await fetch(`/assessments/${jobId}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ schema }) });
    if (!res.ok) {
      setNotice('Save failed (simulated)');
    } else {
      setNotice('Saved');
      setTimeout(()=> setNotice(''), 1500);
    }
  }

  async function submit(values) {
    const res = await fetch(`/assessments/${jobId}/submit`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ jobId, candidateId: null, values }) });
    if (!res.ok) alert('Submit failed (simulated)'); else alert('Submitted! Stored locally.');
  }

  return (
    <div className="row">
      <div className="col">
        <div className="card">
          <div style={{display:'flex', gap:8, alignItems:'center'}}>
            <select value={jobId} onChange={e=>setJobId(e.target.value)}>
              {jobs.map(j=> <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
            <input className="input" value={schema.title} onChange={e=>setSchema({...schema, title: e.target.value})} />
            <button className="btn" onClick={addSection}>Add section</button>
            <button className="btn" onClick={save}>Save</button>
            {notice && <span className="hint">{notice}</span>}
          </div>
          <div style={{marginTop:8}}>
            {(schema.sections||[]).map((s,i)=> (
              <SectionEditor key={s.id} s={s} onChange={(next)=>updateSection(i, next)} onRemove={()=>removeSection(i)} />
            ))}
          </div>
        </div>
      </div>

      <div className="col">
        <div className="card">
          <h3>Live Preview</h3>
          <PreviewForm schema={schema} onSubmit={submit} />
        </div>
      </div>
    </div>
  );
}
