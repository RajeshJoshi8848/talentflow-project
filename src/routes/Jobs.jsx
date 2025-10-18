
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

function JobModal({ initial, onClose, onSave }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [slug, setSlug] = useState(initial?.slug || '');
  const [tags, setTags] = useState(initial?.tags?.join(',') || '');
  const [error, setError] = useState('');

  async function save() {
    setError('');
    if (!title.trim()) return setError('Title is required');
    if (!slug.trim()) return setError('Slug is required');
    try {
      if (initial) {
        const res = await fetch(`/jobs/${initial.id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ title, slug, tags: tags.split(',').map(t=>t.trim()).filter(Boolean) }) });
        if (!res.ok) throw new Error((await res.json()).error || 'Update failed');
      } else {
        const res = await fetch('/jobs', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ title, slug, tags: tags.split(',').map(t=>t.trim()).filter(Boolean) }) });
        if (!res.ok) throw new Error((await res.json()).error || 'Create failed');
      }
      onSave();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="modal">
      <div className="sheet">
        <h3>{initial ? 'Edit Job' : 'Create Job'}</h3>
        <div style={{display:'grid', gap:8}}>
          <label>Title <input className="input" value={title} onChange={e=>setTitle(e.target.value)}/></label>
          <label>Slug <input className="input" value={slug} onChange={e=>setSlug(e.target.value)}/></label>
          <label>Tags (comma-separated) <input className="input" value={tags} onChange={e=>setTags(e.target.value)}/></label>
          {error && <div className="error">{error}</div>}
          <div style={{display:'flex', gap:8, justifyContent:'flex-end'}}>
            <button className="btn secondary" onClick={onClose}>Cancel</button>
            <button className="btn" onClick={save}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Jobs() {
  const params = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);

  async function load() {
    const qs = new URLSearchParams({ page, pageSize, search, status }).toString();
    const res = await fetch(`/jobs?${qs}`);
    const data = await res.json();
    setList(data.data);
    setTotal(data.total);
  }
  useEffect(()=>{ load(); }, [page, pageSize, search, status]);

  useEffect(()=>{
    if (params.jobId) {
      setSearch(params.jobId.slice(0,6));
    }
  }, [params.jobId]);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  async function toggleArchive(j) {
    await fetch(`/jobs/${j.id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ status: j.status==='active'?'archived':'active' }) });
    load();
  }

  async function onDragEnd(result) {
    if (!result.destination) return;
    const from = result.source.index;
    const to = result.destination.index;
    const items = Array.from(list);
    const [moved] = items.splice(from,1);
    items.splice(to,0,moved);
    // optimistic local reindex
    const reordered = items.map((j,idx)=> ({...j, order: list[0].order + idx}));
    setList(reordered);
    const payload = { fromOrder: list[from].order, toOrder: list[to].order };
    const resp = await fetch(`/jobs/${moved.id}/reorder`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    if (!resp.ok) {
      setList(list);
      alert('Reorder failed, rolled back');
    } else {
      load();
    }
  }

  return (
    <div className="row">
      <div className="col">
        <div className="card">
          <div style={{display:'flex', gap:8, alignItems:'center', justifyContent:'space-between'}}>
            <div style={{display:'flex', gap:8}}>
              <input className="input" placeholder="Search title/slug" value={search} onChange={e=>setSearch(e.target.value)} />
              <select value={status} onChange={e=>setStatus(e.target.value)}>
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
              <select value={pageSize} onChange={e=>setPageSize(parseInt(e.target.value))}>
                <option>5</option>
                <option>10</option>
                <option>20</option>
              </select>
            </div>
            <div style={{display:'flex', gap:8}}>
              <button className="btn" onClick={()=>setEditing({})}>Create Job</button>
            </div>
          </div>

          <div style={{marginTop:12}}>
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="jobs">
                {(provided)=>(
                  <div ref={provided.innerRef} {...provided.droppableProps} >
                    {list.map((j,idx)=> (
                      <Draggable key={j.id} draggableId={j.id} index={idx}>
                        {(p)=>(
                          <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps} className="card" style={{marginBottom:8}}>
                            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                              <div>
                                <a href={`/jobs/${j.id}`} onClick={(e)=>{e.preventDefault(); navigate(`/jobs/${j.id}`)}} style={{fontWeight:700}}>{j.title}</a>
                                <span className={`status ${j.status}`}>{j.status}</span>
                                {j.tags?.length>0 && <span className="tag">{j.tags.join(' · ')}</span>}
                              </div>
                              <div style={{display:'flex', gap:8}}>
                                <button className="btn ghost" onClick={()=>setEditing(j)}>Edit</button>
                                <button className="btn secondary" onClick={()=>toggleArchive(j)}>{j.status==='active'?'Archive':'Unarchive'}</button>
                              </div>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          </div>

          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <div>Page {page} / {pages}</div>
            <div style={{display:'flex', gap:8}}>
              <button className="btn ghost" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Prev</button>
              <button className="btn ghost" disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Next</button>
            </div>
          </div>
        </div>
      </div>

      {editing && <JobModal initial={editing.id?editing:null} onClose={()=>setEditing(null)} onSave={()=>{setEditing(null); load();}} />}
    </div>
  );
}
